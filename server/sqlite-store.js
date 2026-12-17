// SQLite is the store of record. The API reads from an in-memory mirror that is
// loaded at boot and written through to SQLite inside a transaction on every
// mutation, so a restart never loses a rupee.
import { DatabaseSync } from 'node:sqlite';
import { createMemoryStore } from '../app/src/core/store.js';
import { buildSeed } from '../app/src/core/seed.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT, email TEXT, currency TEXT,
  auth_provider TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY, monthly_income REAL, payday_day INTEGER,
  savings_balance REAL, monthly_goal_saving REAL, onboarded_at TEXT
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY, user_id TEXT, name TEXT, kind TEXT, icon TEXT, monthly_budget REAL
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY, user_id TEXT, category_id TEXT, amount REAL,
  note TEXT, occurred_at TEXT, source TEXT
);
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY, user_id TEXT, name TEXT, target_amount REAL,
  current_amount REAL, target_date TEXT, created_at TEXT, is_primary INTEGER
);
CREATE TABLE IF NOT EXISTS budgets (
  id TEXT PRIMARY KEY, user_id TEXT, month TEXT, category_id TEXT, planned_amount REAL
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, user_id TEXT, conversation_id TEXT, role TEXT,
  content TEXT, tool_name TEXT, tool_payload_json TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, user_id TEXT, title TEXT, created_at TEXT, updated_at TEXT
);
CREATE TABLE IF NOT EXISTS insights (
  id TEXT PRIMARY KEY, user_id TEXT, kind TEXT, text TEXT, created_at TEXT
);
CREATE TABLE IF NOT EXISTS settings (
  user_id TEXT PRIMARY KEY, notifications INTEGER, character_on INTEGER, weekly_letter INTEGER
);
`;

const TABLES = {
  users: ['id', 'name', 'email', 'currency', 'auth_provider', 'created_at'],
  profiles: ['user_id', 'monthly_income', 'payday_day', 'savings_balance', 'monthly_goal_saving', 'onboarded_at'],
  categories: ['id', 'user_id', 'name', 'kind', 'icon', 'monthly_budget'],
  transactions: ['id', 'user_id', 'category_id', 'amount', 'note', 'occurred_at', 'source'],
  goals: ['id', 'user_id', 'name', 'target_amount', 'current_amount', 'target_date', 'created_at', 'is_primary'],
  budgets: ['id', 'user_id', 'month', 'category_id', 'planned_amount'],
  messages: ['id', 'user_id', 'conversation_id', 'role', 'content', 'tool_name', 'tool_payload_json', 'created_at'],
  conversations: ['id', 'user_id', 'title', 'created_at', 'updated_at'],
  insights: ['id', 'user_id', 'kind', 'text', 'created_at'],
  settings: ['user_id', 'notifications', 'character_on', 'weekly_letter'],
};

const MUTATORS = [
  'updateUser', 'updateProfile', 'updateCategory', 'insertCategory', 'insertTransaction',
  'setBudget', 'updateGoal', 'insertGoal', 'insertMessage', 'createConversation',
  'touchConversation', 'replaceInsights', 'updateSettings',
];

function toSqlValue(v) {
  if (v === undefined || v === null) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v;
}

export function createSqliteStore(path) {
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);

  const existing = db.prepare('SELECT count(*) AS n FROM users').get();
  let initial;
  if (!existing || Number(existing.n) === 0) {
    initial = buildSeed();
  } else {
    initial = {};
    for (const [table, cols] of Object.entries(TABLES)) {
      const rows = db.prepare(`SELECT ${cols.join(', ')} FROM ${table}`).all();
      initial[table] = rows.map((r) => {
        const out = {};
        for (const c of cols) out[c] = r[c];
        return out;
      });
    }
    for (const s of initial.settings || []) {
      s.notifications = Boolean(s.notifications);
      s.character_on = Boolean(s.character_on);
      s.weekly_letter = Boolean(s.weekly_letter);
    }
    for (const g of initial.goals || []) g.is_primary = Boolean(g.is_primary);
  }

  const mem = createMemoryStore(initial);

  function flush() {
    const raw = mem.raw();
    db.exec('BEGIN');
    try {
      for (const [table, cols] of Object.entries(TABLES)) {
        db.exec(`DELETE FROM ${table}`);
        const stmt = db.prepare(
          `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`
        );
        for (const row of raw[table] || []) {
          stmt.run(...cols.map((c) => toSqlValue(row[c])));
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // Seed straight into SQLite on a fresh database.
  flush();

  for (const name of MUTATORS) {
    const original = mem[name].bind(mem);
    mem[name] = (...args) => {
      const result = original(...args);
      flush();
      return result;
    };
  }

  mem.kind = 'sqlite';
  mem.flush = flush;
  mem.resetToSeed = () => {
    const seed = buildSeed();
    mem.reset();
    mem.raw().users = seed.users;
    mem.raw().profiles = seed.profiles;
    mem.raw().categories = seed.categories;
    mem.raw().transactions = seed.transactions;
    mem.raw().goals = seed.goals;
    mem.raw().budgets = seed.budgets;
    mem.raw().messages = seed.messages;
    mem.raw().conversations = seed.conversations;
    mem.raw().insights = seed.insights;
    mem.raw().settings = seed.settings;
    flush();
  };

  return mem;
}
