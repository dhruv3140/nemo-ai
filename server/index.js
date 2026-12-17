// Nemo API. The server owns every number: the app asks, it never computes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createSqliteStore } from './sqlite-store.js';
import { modelConfig, planWithModel } from './model.js';
import { SEED_USER_ID } from '../app/src/core/seed.js';
import { snapshot, computeMonth, goalView } from '../app/src/core/dashboard.js';
import { callTool, findCategory } from '../app/src/core/tools.js';
import { handleChat, messagesFor, QUICK_PROMPTS } from '../app/src/core/chat.js';
import { parseStatementCsv } from '../app/src/core/statement.js';
import { monthKey, formatMoney } from '../app/src/core/numbers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4000);
const DB_PATH = process.env.NEMO_DB || path.join(__dirname, 'nemo.db');
const PUBLIC_DIR = path.join(__dirname, 'public');

const store = createSqliteStore(DB_PATH);
const USER_ID = SEED_USER_ID;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.map': 'application/json',
};

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'cache-control': 'no-store',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5_000_000) reject(new Error('body too large'));
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error('invalid json'));
      }
    });
    req.on('error', reject);
  });
}

function stateFor(conversationId) {
  return {
    ...snapshot(store, USER_ID),
    conversationId: conversationId || null,
    quickPrompts: QUICK_PROMPTS,
    model: modelConfig() ? modelConfig().provider : 'router',
  };
}

function contextPreamble() {
  const m = computeMonth(store, USER_ID, monthKey(new Date()));
  const currency = m.currency;
  const cats = m.categories.map((c) => `${c.name} (${c.kind}, planned ${formatMoney(c.planned, currency, false)})`);
  const goal = goalView(store, USER_ID);
  return [
    `Today is ${new Date().toDateString()}. Currency ${currency}.`,
    `Monthly income ${formatMoney(m.income, currency, false)}. Spent so far ${formatMoney(m.spent, currency, false)}.`,
    `Safe to spend ${formatMoney(m.safeToSpend, currency, false)}.`,
    `Categories: ${cats.join('; ')}.`,
    goal ? `Goal: ${goal.name}, ${formatMoney(goal.currentAmount, currency, false)} of ${formatMoney(goal.targetAmount, currency, false)}.` : 'No goal set.',
  ].join(' ');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    });
    return res.end();
  }

  if (!pathname.startsWith('/api/')) {
    // Static web build with a single-page fallback.
    const safe = pathname === '/' ? '/index.html' : pathname;
    const filePath = path.join(PUBLIC_DIR, path.normalize(safe).replace(/^(\.\.[/\\])+/, ''));
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
      return fs.createReadStream(filePath).pipe(res);
    }
    const indexPath = path.join(PUBLIC_DIR, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.writeHead(200, { 'content-type': MIME['.html'] });
      return fs.createReadStream(indexPath).pipe(res);
    }
    return send(res, 404, { error: 'not found', hint: 'Run the web export to serve the app here.' });
  }

  try {
    if (pathname === '/api/health') {
      return send(res, 200, {
        ok: true,
        store: store.kind,
        model: modelConfig() ? modelConfig().provider : 'router',
        month: monthKey(new Date()),
      });
    }

    if (pathname === '/api/session' && req.method === 'POST') {
      const body = await readBody(req);
      const user = store.user(USER_ID);
      if (user && (body.email || body.name)) {
        store.updateUser(USER_ID, {
          email: body.email || user.email,
          name: body.name || user.name,
          auth_provider: body.provider || 'email',
        });
      }
      return send(res, 200, { ok: true, state: stateFor(null) });
    }

    if (pathname === '/api/state' && req.method === 'GET') {
      const convId = url.searchParams.get('conversation_id');
      return send(res, 200, {
        ok: true,
        state: stateFor(convId),
        messages: convId ? messagesFor(store, USER_ID, convId) : [],
      });
    }

    if (pathname === '/api/onboarding' && req.method === 'POST') {
      const body = await readBody(req);
      const now = new Date();
      const currency = body.currency || 'INR';

      store.updateUser(USER_ID, {
        name: body.name || store.user(USER_ID).name,
        currency,
        auth_provider: body.provider || 'email',
      });
      store.updateProfile(USER_ID, {
        monthly_income: Number(body.monthlyIncome) || 0,
        payday_day: Number(body.paydayDay) || 1,
        savings_balance: Number(body.savingsBalance) || 0,
        monthly_goal_saving: Number(body.monthlyGoalSaving) || 0,
        onboarded_at: now.toISOString(),
      });

      const month = monthKey(now);
      const existing = store.categories(USER_ID);
      const upsert = (name, kind, amount, icon) => {
        const found = existing.find((c) => c.name.toLowerCase() === name.toLowerCase());
        if (found) {
          store.updateCategory(found.id, { monthly_budget: Number(amount) || 0, kind: found.kind === 'goal' ? 'goal' : kind });
          store.setBudget(USER_ID, month, found.id, Number(amount) || 0);
          return found;
        }
        const row = store.insertCategory({
          user_id: USER_ID,
          name,
          kind,
          icon: icon || (kind === 'fixed' ? 'receipt' : 'bag'),
          monthly_budget: Number(amount) || 0,
        });
        store.setBudget(USER_ID, month, row.id, Number(amount) || 0);
        return row;
      };

      for (const item of body.fixed || []) upsert(item.name, 'fixed', item.amount, item.icon);
      for (const item of body.variable || []) upsert(item.name, 'variable', item.amount, item.icon);

      if (body.goal && (body.goal.targetAmount || body.goal.name)) {
        const goal = store.primaryGoal(USER_ID);
        const patch = {
          name: body.goal.name || (goal ? goal.name : 'Savings goal'),
          target_amount: Number(body.goal.targetAmount) || (goal ? goal.target_amount : 0),
          target_date: body.goal.targetDate || (goal ? goal.target_date : null),
        };
        if (goal) store.updateGoal(goal.id, patch);
        else
          store.insertGoal({
            user_id: USER_ID,
            ...patch,
            current_amount: Number(body.savingsBalance) || 0,
            created_at: now.toISOString(),
            is_primary: true,
          });
        const goalCat = store.categories(USER_ID).find((c) => c.kind === 'goal');
        if (goalCat) {
          const planned = Number(body.monthlyGoalSaving) || 0;
          if (planned) store.setBudget(USER_ID, month, goalCat.id, planned);
        }
      }

      return send(res, 200, { ok: true, state: stateFor(null) });
    }

    if (pathname === '/api/chat' && req.method === 'POST') {
      const body = await readBody(req);
      const text = String(body.text || '').slice(0, 500);
      if (!text.trim()) return send(res, 400, { ok: false, error: 'empty message' });

      let plan = null;
      if (modelConfig()) {
        const mp = await planWithModel(text, { currency: store.user(USER_ID).currency, preamble: contextPreamble() });
        if (mp && mp.tool) plan = { tool: mp.tool, args: mp.args };
      }

      const result = handleChat(store, USER_ID, text, {
        conversationId: body.conversation_id,
        plan,
      });
      return send(res, 200, { ok: true, ...result });
    }

    if (pathname === '/api/messages' && req.method === 'GET') {
      const convId = url.searchParams.get('conversation_id');
      return send(res, 200, { ok: true, messages: messagesFor(store, USER_ID, convId) });
    }

    if (pathname === '/api/budget' && req.method === 'POST') {
      const body = await readBody(req);
      const month = body.month || monthKey(new Date());
      const amount = Number(body.planned_amount) || 0;
      const cat = body.category_id
        ? store.category(USER_ID, body.category_id)
        : findCategory(store, USER_ID, body.category || '');
      if (!cat) return send(res, 400, { ok: false, error: 'unknown category' });
      store.setBudget(USER_ID, month, cat.id, amount);
      store.updateCategory(cat.id, { monthly_budget: amount });
      return send(res, 200, { ok: true, state: stateFor(null) });
    }

    if (pathname === '/api/goal' && req.method === 'POST') {
      const body = await readBody(req);
      const result = callTool(store, USER_ID, 'set_goal', {
        name: body.name,
        target_amount: body.target_amount,
        target_date: body.target_date,
      });
      return send(res, 200, { ok: result.ok, tool: result, state: stateFor(null) });
    }

    if (pathname === '/api/goal/contribute' && req.method === 'POST') {
      const body = await readBody(req);
      const amount = Number(body.amount) || 0;
      const goal = store.primaryGoal(USER_ID);
      const goalCat = store.categories(USER_ID).find((c) => c.kind === 'goal');
      if (!goal || !goalCat || !amount) return send(res, 400, { ok: false, error: 'no goal or amount' });
      store.insertTransaction({
        user_id: USER_ID,
        category_id: goalCat.id,
        amount,
        note: body.note || `${goal.name} top-up`,
        occurred_at: new Date().toISOString(),
        source: 'manual',
      });
      store.updateGoal(goal.id, { current_amount: Number(goal.current_amount) + amount });
      store.updateProfile(USER_ID, {
        savings_balance: (Number(store.profile(USER_ID).savings_balance) || 0) + amount,
      });
      return send(res, 200, {
        ok: true,
        state: stateFor(null),
        human_summary: `Added ${formatMoney(amount, store.user(USER_ID).currency)} to ${goal.name}`,
      });
    }

    if (pathname === '/api/transaction' && req.method === 'POST') {
      const body = await readBody(req);
      const amount = Number(body.amount) || 0;
      if (!amount) return send(res, 400, { ok: false, error: 'amount required' });
      const cat = body.category_id
        ? store.category(USER_ID, body.category_id)
        : findCategory(store, USER_ID, body.category || body.note || '');
      store.insertTransaction({
        user_id: USER_ID,
        category_id: cat ? cat.id : null,
        amount,
        note: body.note || 'Added manually',
        occurred_at: body.occurred_at || new Date().toISOString(),
        source: 'manual',
      });
      return send(res, 200, { ok: true, state: stateFor(null) });
    }

    if (pathname === '/api/statement/parse' && req.method === 'POST') {
      const body = await readBody(req);
      const result = parseStatementCsv(store, USER_ID, body.csv || '', body.filename || 'statement.csv');
      return send(res, 200, { ok: result.ok, result });
    }

    if (pathname === '/api/statement/commit' && req.method === 'POST') {
      const body = await readBody(req);
      const rows = Array.isArray(body.rows) ? body.rows : [];
      let added = 0;
      for (const row of rows) {
        if (row.include === false) continue;
        const cat = row.categoryId
          ? store.category(USER_ID, row.categoryId)
          : findCategory(store, USER_ID, row.description || '');
        store.insertTransaction({
          user_id: USER_ID,
          category_id: cat ? cat.id : null,
          amount: Number(row.amount) || 0,
          note: row.description || 'From statement',
          occurred_at: row.date || new Date().toISOString(),
          source: 'statement',
        });
        added += 1;
      }
      return send(res, 200, { ok: true, added, state: stateFor(null) });
    }

    if (pathname === '/api/settings' && req.method === 'POST') {
      const body = await readBody(req);
      const patch = {};
      for (const key of ['notifications', 'character_on', 'weekly_letter']) {
        if (key in body) patch[key] = Boolean(body[key]);
      }
      store.updateSettings(USER_ID, patch);
      return send(res, 200, { ok: true, state: stateFor(null) });
    }

    if (pathname === '/api/reset' && req.method === 'POST') {
      store.resetToSeed();
      return send(res, 200, { ok: true, state: stateFor(null) });
    }

    return send(res, 404, { ok: false, error: `no route ${pathname}` });
  } catch (err) {
    return send(res, 500, { ok: false, error: String(err && err.message), stack: String(err && err.stack) });
  }
});

server.listen(PORT, () => {
  console.log(`Nemo API on http://localhost:${PORT} (store: ${store.kind}, model: ${modelConfig() ? modelConfig().provider : 'router'})`);
});
