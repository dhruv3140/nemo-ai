// Every number the app shows is computed here, on the server, and handed to the
// client as one snapshot. The client renders it; it never adds up a total itself,
// so a chat answer and the dashboard can never disagree.
import { monthKey, daysInMonth, formatMoney } from './numbers.js';

export const EXPENSE_KINDS = ['fixed', 'variable'];

export function monthTransactions(store, userId, month) {
  return store.transactions(userId).filter((t) => (t.occurred_at || '').slice(0, 7) === month);
}

export function budgetFor(store, userId, month, categoryId) {
  const row = store.budgets(userId).find((b) => b.month === month && b.category_id === categoryId);
  return row ? Number(row.planned_amount) : 0;
}

// Safe to spend = what is genuinely free after this month's fixed obligations,
// money already moved to goals, and what is still promised to planned budgets.
export function computeMonth(store, userId, month, now = new Date()) {
  const profile = store.profile(userId) || { monthly_income: 0 };
  const currency = (store.user(userId) || {}).currency || 'INR';
  const categories = store.categories(userId);
  const txns = monthTransactions(store, userId, month);

  const byCategory = new Map();
  for (const c of categories) byCategory.set(c.id, { spent: 0, count: 0 });
  let spent = 0;
  let goalSaved = 0;

  for (const t of txns) {
    const cat = categories.find((c) => c.id === t.category_id);
    const amount = Number(t.amount) || 0;
    const bucket = byCategory.get(t.category_id);
    if (bucket) {
      bucket.spent += amount;
      bucket.count += 1;
    }
    if (cat && cat.kind === 'goal') goalSaved += amount;
    else spent += amount;
  }

  const rows = categories
    .filter((c) => c.kind !== 'goal')
    .map((c) => {
      const planned = budgetFor(store, userId, month, c.id) || Number(c.monthly_budget) || 0;
      const s = byCategory.get(c.id).spent;
      return {
        id: c.id,
        name: c.name,
        kind: c.kind,
        icon: c.icon,
        planned,
        spent: s,
        left: planned - s,
        over: planned > 0 && s > planned,
        share: 0,
      };
    });

  const plannedTotal = rows.reduce((a, r) => a + r.planned, 0);
  const remainingPlanned = rows.reduce((a, r) => a + Math.max(0, r.planned - r.spent), 0);
  const income = Number(profile.monthly_income) || 0;
  const safeToSpend = Math.max(0, income - spent - goalSaved - remainingPlanned);

  for (const r of rows) r.share = spent > 0 ? r.spent / spent : 0;
  const donut = rows
    .filter((r) => r.spent > 0)
    .sort((a, b) => b.spent - a.spent)
    .map((r) => ({ id: r.id, name: r.name, amount: r.spent, share: r.share }));

  const isCurrent = month === monthKey(now);
  const day = isCurrent ? now.getDate() : daysInMonth(month + '-01');
  const total = daysInMonth(month + '-01');
  const daysLeft = Math.max(0, total - day);

  return {
    month,
    currency,
    income,
    spent,
    goalSaved,
    plannedTotal,
    remainingPlanned,
    remaining: income - spent - goalSaved,
    safeToSpend,
    daysLeft,
    daysElapsed: day,
    daysTotal: total,
    categories: rows,
    donut,
    topCategory: donut[0] || null,
    overBudget: rows.filter((r) => r.over),
  };
}

export function goalView(store, userId) {
  const g = store.primaryGoal(userId);
  if (!g) return null;
  const target = Number(g.target_amount) || 0;
  const current = Number(g.current_amount) || 0;
  return {
    id: g.id,
    name: g.name,
    targetAmount: target,
    currentAmount: current,
    targetDate: g.target_date,
    progress: target > 0 ? Math.min(1, current / target) : 0,
    left: Math.max(0, target - current),
    contributions: store
      .transactions(userId)
      .filter((t) => {
        const cat = store.categories(userId).find((c) => c.id === t.category_id);
        return cat && cat.kind === 'goal';
      })
      .slice(0, 12)
      .map((t) => ({ id: t.id, amount: Number(t.amount), at: t.occurred_at, note: t.note })),
  };
}

// One concrete next action, chosen by the numbers rather than by a template dump.
export function buildInsight(store, userId, month, now = new Date()) {
  const m = computeMonth(store, userId, month, now);
  const goal = goalView(store, userId);
  const currency = m.currency;
  const money = (n) => formatMoney(n, currency);

  if (m.overBudget.length) {
    const over = m.overBudget.slice().sort((a, b) => b.spent - b.planned - (a.spent - a.planned))[0];
    const donor = m.categories
      .filter((c) => c.id !== over.id && c.left > 0)
      .sort((a, b) => b.left - a.left)[0];
    const gap = over.spent - over.planned;
    const move = Math.max(500, Math.ceil(gap / 100) * 100 + 200);
    const text = donor
      ? `${over.name} is ${money(gap)} over its ${money(over.planned)} plan. Move ${money(
          Math.min(move, donor.left)
        )} from ${donor.name}, or hold off on ${over.name.toLowerCase()} for ${Math.max(
          3,
          Math.round(m.daysLeft / 2)
        )} days.`
      : `${over.name} is ${money(gap)} over its ${money(over.planned)} plan. Slow it down for the rest of the month.`;
    return {
      kind: 'over_budget',
      title: 'One thing to fix',
      text,
      action: { label: `Fix ${over.name}`, type: 'budget', categoryId: over.id },
    };
  }

  if (m.income > 0) {
    const pace = m.daysElapsed > 0 ? m.spent / m.daysElapsed : 0;
    const projected = Math.round(pace * m.daysTotal);
    if (projected > m.plannedTotal && m.plannedTotal > 0) {
      return {
        kind: 'pace',
        title: 'Watch the pace',
        text: `At today's pace you'll end the month near ${money(projected)}, about ${money(
          projected - m.plannedTotal
        )} above your plan. Two quieter weeks fixes it.`,
        action: { label: 'Adjust budget', type: 'budget' },
      };
    }
  }

  if (goal && goal.progress < 1) {
    const perMonth = Math.ceil(goal.left / 6 / 500) * 500;
    return {
      kind: 'goal',
      title: 'On your goal',
      text: `${money(perMonth)} a month for six months finishes ${goal.name.toLowerCase()}. You're ${Math.round(
        goal.progress * 100
      )}% there.`,
      action: { label: 'Add to goal', type: 'goal' },
    };
  }

  return {
    kind: 'steady',
    title: 'All steady',
    text: `Nothing needs you today. ${money(m.safeToSpend)} is still free to spend this month.`,
    action: { label: 'See budget', type: 'budget' },
  };
}

export function snapshot(store, userId, opts = {}) {
  const now = opts.now ? new Date(opts.now) : new Date();
  const month = opts.month || monthKey(now);
  const user = store.user(userId) || {};
  const profile = store.profile(userId) || {};
  const m = computeMonth(store, userId, month, now);
  const insight = buildInsight(store, userId, month, now);
  const cats = new Map(store.categories(userId).map((c) => [c.id, c]));

  const recent = monthTransactions(store, userId, month)
    .slice()
    .sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1))
    .slice(0, 8)
    .map((t) => ({
      id: t.id,
      amount: Number(t.amount),
      note: t.note,
      at: t.occurred_at,
      source: t.source,
      category: (cats.get(t.category_id) || {}).name || 'Other',
      icon: (cats.get(t.category_id) || {}).icon || 'dot',
      kind: (cats.get(t.category_id) || {}).kind || 'variable',
    }));

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      currency: user.currency || 'INR',
      authProvider: user.auth_provider,
    },
    profile: {
      monthlyIncome: Number(profile.monthly_income) || 0,
      paydayDay: Number(profile.payday_day) || 1,
      savingsBalance: Number(profile.savings_balance) || 0,
      onboarded: Boolean(profile.onboarded_at),
      monthlyGoalSaving: Number(profile.monthly_goal_saving) || 0,
    },
    month: m,
    goal: goalView(store, userId),
    insight,
    recent,
    categories: store.categories(userId).map((c) => ({
      id: c.id,
      name: c.name,
      kind: c.kind,
      icon: c.icon,
      monthlyBudget: Number(c.monthly_budget) || 0,
      planned: budgetFor(store, userId, month, c.id) || Number(c.monthly_budget) || 0,
    })),
    conversations: store.conversations(userId).map((c) => ({
      id: c.id,
      title: c.title,
      updatedAt: c.updated_at,
    })),
    settings: store.settings(userId) || {
      notifications: true,
      character_on: true,
      weekly_letter: true,
    },
  };
}
