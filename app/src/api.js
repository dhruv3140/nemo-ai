// The client talks to the API. If the API cannot be reached, the same domain
// rules run on the device against a local store, so the APK still works with no
// server. Both paths return the same shape.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

import { createMemoryStore } from './core/store';
import { buildSeed, SEED_USER_ID } from './core/seed';
import { snapshot } from './core/dashboard';
import { handleChat, messagesFor, QUICK_PROMPTS } from './core/chat';
import { callTool, findCategory } from './core/tools';
import { parseStatementCsv } from './core/statement';
import { monthKey, formatMoney } from './core/numbers';

const STORAGE_KEY = 'nemo.store.v1';
const USER = SEED_USER_ID;

function resolveBase() {
  const configured = Constants?.expoConfig?.extra?.apiUrl;
  if (configured) return String(configured).replace(/\/$/, '');
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return '';
    const { origin, port } = window.location;
    if (port === '8081' || port === '19006') return 'http://localhost:4000';
    return origin;
  }
  return '';
}

export const API_BASE = resolveBase();

async function request(path, options = {}, timeout = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'content-type': 'application/json' },
      signal: controller.signal,
      ...options,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- local engine: same rules, no server ---------- */

function createLocalEngine() {
  let store = null;
  let ready = null;

  const load = async () => {
    if (store) return store;
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      store = createMemoryStore(raw ? JSON.parse(raw) : buildSeed());
    } catch (err) {
      store = createMemoryStore(buildSeed());
    }
    return store;
  };

  const save = async () => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(store.raw()));
    } catch (err) {
      /* storage is best effort on device */
    }
  };

  return {
    async state(conversationId) {
      await load();
      return {
        state: { ...snapshot(store, USER), conversationId: conversationId || null, quickPrompts: QUICK_PROMPTS, model: 'router' },
        messages: conversationId ? messagesFor(store, USER, conversationId) : [],
      };
    },
    async session(body) {
      await load();
      if (body && (body.email || body.name)) {
        store.updateUser(USER, {
          email: body.email || store.user(USER).email,
          name: body.name || store.user(USER).name,
          auth_provider: body.provider || 'email',
        });
        await save();
      }
      return this.state(null);
    },
    async onboarding(body) {
      await load();
      const now = new Date();
      store.updateUser(USER, {
        name: body.name || store.user(USER).name,
        currency: body.currency || 'INR',
        auth_provider: body.provider || 'email',
      });
      store.updateProfile(USER, {
        monthly_income: Number(body.monthlyIncome) || 0,
        payday_day: Number(body.paydayDay) || 1,
        savings_balance: Number(body.savingsBalance) || 0,
        monthly_goal_saving: Number(body.monthlyGoalSaving) || 0,
        onboarded_at: now.toISOString(),
      });
      const month = monthKey(now);
      const existing = store.categories(USER);
      const upsert = (name, kind, amount, icon) => {
        const found = existing.find((c) => c.name.toLowerCase() === String(name).toLowerCase());
        if (found) {
          store.updateCategory(found.id, {
            monthly_budget: Number(amount) || 0,
            kind: found.kind === 'goal' ? 'goal' : kind,
          });
          store.setBudget(USER, month, found.id, Number(amount) || 0);
          return found;
        }
        const row = store.insertCategory({
          user_id: USER,
          name,
          kind,
          icon: icon || (kind === 'fixed' ? 'receipt' : 'bag'),
          monthly_budget: Number(amount) || 0,
        });
        store.setBudget(USER, month, row.id, Number(amount) || 0);
        return row;
      };
      for (const item of body.fixed || []) upsert(item.name, 'fixed', item.amount, item.icon);
      for (const item of body.variable || []) upsert(item.name, 'variable', item.amount, item.icon);
      if (body.goal && (body.goal.targetAmount || body.goal.name)) {
        const goal = store.primaryGoal(USER);
        const patch = {
          name: body.goal.name || (goal ? goal.name : 'Savings goal'),
          target_amount: Number(body.goal.targetAmount) || (goal ? goal.target_amount : 0),
          target_date: body.goal.targetDate || (goal ? goal.target_date : null),
        };
        if (goal) store.updateGoal(goal.id, patch);
        else
          store.insertGoal({
            user_id: USER,
            ...patch,
            current_amount: Number(body.savingsBalance) || 0,
            created_at: now.toISOString(),
            is_primary: true,
          });
      }
      await save();
      return this.state(null);
    },
    async chat(text, conversationId) {
      await load();
      const result = handleChat(store, USER, text, { conversationId });
      await save();
      return result;
    },
    async setBudget(body) {
      await load();
      const month = body.month || monthKey(new Date());
      const cat = body.category_id
        ? store.category(USER, body.category_id)
        : findCategory(store, USER, body.category || '');
      if (cat) {
        store.setBudget(USER, month, cat.id, Number(body.planned_amount) || 0);
        store.updateCategory(cat.id, { monthly_budget: Number(body.planned_amount) || 0 });
        await save();
      }
      return this.state(null);
    },
    async setGoal(body) {
      await load();
      const result = callTool(store, USER, 'set_goal', {
        name: body.name,
        target_amount: body.target_amount,
        target_date: body.target_date,
      });
      await save();
      return { ok: result.ok, tool: result, state: (await this.state(null)).state };
    },
    async contribute(body) {
      await load();
      const amount = Number(body.amount) || 0;
      const goal = store.primaryGoal(USER);
      const goalCat = store.categories(USER).find((c) => c.kind === 'goal');
      if (goal && goalCat && amount) {
        store.insertTransaction({
          user_id: USER,
          category_id: goalCat.id,
          amount,
          note: body.note || `${goal.name} top-up`,
          occurred_at: new Date().toISOString(),
          source: 'manual',
        });
        store.updateGoal(goal.id, { current_amount: Number(goal.current_amount) + amount });
        store.updateProfile(USER, {
          savings_balance: (Number(store.profile(USER).savings_balance) || 0) + amount,
        });
        await save();
      }
      return {
        ok: true,
        state: (await this.state(null)).state,
        human_summary: goal ? `Added ${formatMoney(amount, 'INR')} to ${goal.name}` : 'Added',
      };
    },
    async addTransaction(body) {
      await load();
      const cat = body.category_id
        ? store.category(USER, body.category_id)
        : findCategory(store, USER, body.category || body.note || '');
      store.insertTransaction({
        user_id: USER,
        category_id: cat ? cat.id : null,
        amount: Number(body.amount) || 0,
        note: body.note || 'Added manually',
        occurred_at: body.occurred_at || new Date().toISOString(),
        source: 'manual',
      });
      await save();
      return this.state(null);
    },
    async parseStatement(csv, filename) {
      await load();
      return parseStatementCsv(store, USER, csv, filename);
    },
    async commitStatement(rows) {
      await load();
      let added = 0;
      for (const row of rows) {
        if (row.include === false) continue;
        const cat = row.categoryId
          ? store.category(USER, row.categoryId)
          : findCategory(store, USER, row.description || '');
        store.insertTransaction({
          user_id: USER,
          category_id: cat ? cat.id : null,
          amount: Number(row.amount) || 0,
          note: row.description || 'From statement',
          occurred_at: row.date || new Date().toISOString(),
          source: 'statement',
        });
        added += 1;
      }
      await save();
      return { added, ...(await this.state(null)) };
    },
    async settings(body) {
      await load();
      const patch = {};
      for (const key of ['notifications', 'character_on', 'weekly_letter']) {
        if (key in body) patch[key] = Boolean(body[key]);
      }
      store.updateSettings(USER, patch);
      await save();
      return this.state(null);
    },
    async reset() {
      await load();
      const seed = buildSeed();
      const raw = store.raw();
      Object.assign(raw, JSON.parse(JSON.stringify(seed)));
      await save();
      return this.state(null);
    },
    async getMessages(conversationId) {
      await load();
      return messagesFor(store, USER, conversationId);
    },
  };
}

/* ---------- the facade ---------- */

class Client {
  constructor() {
    this.mode = API_BASE ? 'unknown' : 'local';
    this.local = createLocalEngine();
  }

  async useRemote() {
    if (!API_BASE) return false;
    try {
      await request('/api/health', {}, 2500);
      return true;
    } catch (err) {
      return false;
    }
  }

  async state(conversationId) {
    if (this.mode === 'unknown') this.mode = (await this.useRemote()) ? 'remote' : 'local';
    if (this.mode === 'remote') {
      try {
        const q = conversationId ? `?conversation_id=${encodeURIComponent(conversationId)}` : '';
        return await request(`/api/state${q}`);
      } catch (err) {
        this.mode = 'local';
      }
    }
    return this.local.state(conversationId);
  }

  async post(path, body, localFn) {
    if (this.mode === 'unknown') this.mode = (await this.useRemote()) ? 'remote' : 'local';
    if (this.mode === 'remote') {
      try {
        return await request(path, { method: 'POST', body: JSON.stringify(body) });
      } catch (err) {
        this.mode = 'local';
      }
    }
    return localFn();
  }

  session(body) {
    return this.post('/api/session', body, () => this.local.session(body));
  }

  onboarding(body) {
    return this.post('/api/onboarding', body, () => this.local.onboarding(body));
  }

  chat(text, conversationId) {
    return this.post('/api/chat', { text, conversation_id: conversationId }, () =>
      this.local.chat(text, conversationId)
    );
  }

  setBudget(body) {
    return this.post('/api/budget', body, () => this.local.setBudget(body));
  }

  setGoal(body) {
    return this.post('/api/goal', body, () => this.local.setGoal(body));
  }

  contribute(body) {
    return this.post('/api/goal/contribute', body, () => this.local.contribute(body));
  }

  addTransaction(body) {
    return this.post('/api/transaction', body, () => this.local.addTransaction(body));
  }

  parseStatement(csv, filename) {
    return this.post('/api/statement/parse', { csv, filename }, () => this.local.parseStatement(csv, filename));
  }

  commitStatement(rows) {
    return this.post('/api/statement/commit', { rows }, () => this.local.commitStatement(rows));
  }

  settings(body) {
    return this.post('/api/settings', body, () => this.local.settings(body));
  }

  reset() {
    return this.post('/api/reset', {}, () => this.local.reset());
  }

  getMessages(conversationId) {
    return this.local.getMessages(conversationId);
  }
}

export const client = new Client();
