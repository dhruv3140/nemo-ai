// The domain store interface used by every rule in the app.
// The server backs it with SQLite; the app falls back to this in-memory version
// when the API is unreachable, so the APK is never a dead screen.
// Both implement the same handful of methods, so tools.js / dashboard.js /
// router.js never know which one they are talking to.

export function createMemoryStore(seed) {
  const db = JSON.parse(JSON.stringify(seed || {}));
  db.users = db.users || [];
  db.profiles = db.profiles || [];
  db.categories = db.categories || [];
  db.transactions = db.transactions || [];
  db.goals = db.goals || [];
  db.budgets = db.budgets || [];
  db.messages = db.messages || [];
  db.conversations = db.conversations || [];
  db.insights = db.insights || [];
  db.settings = db.settings || [];

  let counter = 0;
  const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;

  const api = {
    kind: 'memory',
    raw: () => db,

    user(userId) {
      return db.users.find((u) => u.id === userId) || null;
    },
    updateUser(userId, patch) {
      const u = api.user(userId);
      if (u) Object.assign(u, patch);
      return u;
    },

    profile(userId) {
      return db.profiles.find((p) => p.user_id === userId) || null;
    },
    updateProfile(userId, patch) {
      let p = api.profile(userId);
      if (!p) {
        p = { user_id: userId };
        db.profiles.push(p);
      }
      Object.assign(p, patch);
      return p;
    },

    categories(userId) {
      return db.categories.filter((c) => c.user_id === userId);
    },
    category(userId, id) {
      return db.categories.find((c) => c.id === id && c.user_id === userId) || null;
    },
    updateCategory(id, patch) {
      const c = db.categories.find((x) => x.id === id);
      if (c) Object.assign(c, patch);
      return c;
    },
    insertCategory(cat) {
      const row = { id: id('cat'), ...cat };
      db.categories.push(row);
      return row;
    },

    transactions(userId) {
      return db.transactions
        .filter((t) => t.user_id === userId)
        .sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1));
    },
    insertTransaction(tx) {
      const row = { id: id('txn'), ...tx };
      db.transactions.push(row);
      return row;
    },

    budgets(userId) {
      return db.budgets.filter((b) => b.user_id === userId);
    },
    setBudget(userId, month, categoryId, planned) {
      let row = db.budgets.find(
        (b) => b.user_id === userId && b.month === month && b.category_id === categoryId
      );
      if (!row) {
        row = { id: id('bud'), user_id: userId, month, category_id: categoryId, planned_amount: planned };
        db.budgets.push(row);
      } else {
        row.planned_amount = planned;
      }
      return row;
    },

    goals(userId) {
      return db.goals.filter((g) => g.user_id === userId);
    },
    primaryGoal(userId) {
      const list = api.goals(userId);
      return list.find((g) => g.is_primary) || list[0] || null;
    },
    updateGoal(goalId, patch) {
      const g = db.goals.find((x) => x.id === goalId);
      if (g) Object.assign(g, patch);
      return g;
    },
    insertGoal(goal) {
      const row = { id: id('goal'), ...goal };
      db.goals.push(row);
      return row;
    },

    messages(userId, conversationId) {
      return db.messages
        .filter((m) => m.user_id === userId && (!conversationId || m.conversation_id === conversationId))
        .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    },
    insertMessage(msg) {
      const row = { id: id('msg'), ...msg };
      db.messages.push(row);
      return row;
    },

    conversations(userId) {
      return db.conversations
        .filter((c) => c.user_id === userId)
        .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
    },
    conversation(convId) {
      return db.conversations.find((c) => c.id === convId) || null;
    },
    createConversation(userId, title) {
      const now = new Date().toISOString();
      const row = { id: id('conv'), user_id: userId, title, created_at: now, updated_at: now };
      db.conversations.push(row);
      return row;
    },
    touchConversation(convId, title) {
      const c = db.conversations.find((x) => x.id === convId);
      if (c) {
        c.updated_at = new Date().toISOString();
        if (title) c.title = title;
      }
      return c;
    },

    insights(userId) {
      return db.insights.filter((i) => i.user_id === userId);
    },
    replaceInsights(userId, list) {
      db.insights = db.insights.filter((i) => i.user_id !== userId);
      for (const item of list) db.insights.push({ id: id('ins'), user_id: userId, ...item });
      return db.insights.filter((i) => i.user_id === userId);
    },

    settings(userId) {
      return db.settings.find((s) => s.user_id === userId) || null;
    },
    updateSettings(userId, patch) {
      let s = api.settings(userId);
      if (!s) {
        s = { user_id: userId, notifications: true, character_on: true, weekly_letter: true };
        db.settings.push(s);
      }
      Object.assign(s, patch);
      return s;
    },

    reset() {
      db.transactions = [];
      db.messages = [];
      db.conversations = [];
      db.budgets = [];
      db.goals = [];
      db.insights = [];
    },
  };

  return api;
}
