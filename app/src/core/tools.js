// The eight tools. One contract, used by the fallback router and by any hosted
// model that gets dropped in later. Every tool returns
// { ok, updated_fields, human_summary } so the UI can show an action chip and
// refresh the dashboard from the same response.
import { formatMoney, monthKey, formatMonthYear } from './numbers.js';
import { computeMonth, goalView, snapshot, budgetFor } from './dashboard.js';

export const TOOL_SPECS = [
  {
    name: 'set_goal',
    description: 'Create or update the primary savings goal.',
    params: {
      name: { type: 'string', description: 'Goal name, for example Emergency fund' },
      target_amount: { type: 'number', description: 'Target amount in the user currency' },
      target_date: { type: 'string', description: 'Target date, YYYY-MM-DD' },
    },
  },
  {
    name: 'log_expense',
    description: 'Record money the user spent.',
    params: {
      amount: { type: 'number', required: true },
      category: { type: 'string', description: 'Category name' },
      note: { type: 'string' },
      occurred_at: { type: 'string', description: 'ISO date, defaults to now' },
    },
  },
  {
    name: 'update_income',
    description: 'Set the monthly take-home income.',
    params: { monthly_income: { type: 'number', required: true } },
  },
  {
    name: 'set_budget',
    description: 'Set the planned monthly amount for one category.',
    params: {
      category: { type: 'string', required: true },
      planned_amount: { type: 'number', required: true },
    },
  },
  {
    name: 'get_summary',
    description: 'Income, spent, remaining and top category for a period. Read only.',
    params: { period: { type: 'string', enum: ['this_month', 'last_month'] } },
  },
  {
    name: 'get_spend_by_category',
    description: 'Spending broken down by category for a period. Read only.',
    params: { period: { type: 'string', enum: ['this_month', 'last_month'] } },
  },
  {
    name: 'afford_check',
    description: 'Check a purchase against safe-to-spend and return a verdict.',
    params: {
      amount: { type: 'number', required: true },
      note: { type: 'string' },
    },
  },
  {
    name: 'list_goals',
    description: 'List goals with progress. Read only.',
    params: {},
  },
];

const MATCH_WORDS = {
  food: ['food', 'eat', 'eating', 'lunch', 'dinner', 'breakfast', 'snack', 'snacks', 'chai', 'coffee', 'cafe', 'groceries', 'grocery', 'swiggy', 'zomato', 'restaurant', 'meal', 'milk', 'fruit'],
  transport: ['transport', 'travel', 'uber', 'ola', 'cab', 'auto', 'metro', 'bus', 'train', 'petrol', 'fuel', 'diesel', 'parking', 'rickshaw'],
  shopping: ['shopping', 'shop', 'amazon', 'flipkart', 'myntra', 'clothes', 'clothing', 'shirt', 't-shirt', 'shoes', 'headphones', 'phone case', 'gadget', 'electronics', 'order'],
  rent: ['rent', 'pg', 'hostel', 'landlord', 'deposit'],
  'bills & emi': ['bill', 'bills', 'electricity', 'water', 'wifi', 'internet', 'broadband', 'recharge', 'mobile', 'emi', 'loan', 'insurance', 'subscription', 'netflix', 'spotify'],
};

export function findCategory(store, userId, text) {
  const all = store.categories(userId);
  const lower = String(text || '').toLowerCase().trim();
  if (!lower) return null;

  let best = null;
  for (const c of all) {
    const name = c.name.toLowerCase();
    if (lower === name) return c;
    if (lower.includes(name)) best = best || c;
    if (name.includes(lower) && lower.length >= 3) best = best || c;
  }
  if (best) return best;

  const categories = all.filter((c) => c.kind !== 'goal');
  for (const c of categories) {
    const words = MATCH_WORDS[c.name.toLowerCase()] || [];
    if (words.some((w) => lower.includes(w))) return c;
  }
  // Anything unrecognised is variable spending.
  return categories.find((c) => c.kind === 'variable' && /other/i.test(c.name)) || null;
}

function periodMonth(period, now) {
  const nowDate = now || new Date();
  if (period === 'last_month') {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - 1, 1);
    return monthKey(d);
  }
  return monthKey(nowDate);
}

export function callTool(store, userId, name, args = {}, opts = {}) {
  const now = opts.now ? new Date(opts.now) : new Date();
  const currency = (store.user(userId) || {}).currency || 'INR';
  const money = (n) => formatMoney(n, currency);
  const month = monthKey(now);

  switch (name) {
    case 'set_goal': {
      const goal = store.primaryGoal(userId);
      const target = Number(args.target_amount) || null;
      const patch = {};
      if (args.name) patch.name = String(args.name);
      if (target) patch.target_amount = target;
      if (args.target_date) patch.target_date = args.target_date;
      if (!Object.keys(patch).length) {
        return { ok: false, updated_fields: {}, human_summary: 'I need a target amount for that goal.' };
      }
      let updated;
      if (goal) {
        updated = store.updateGoal(goal.id, patch);
      } else {
        updated = store.insertGoal({
          user_id: userId,
          name: patch.name || 'Savings goal',
          target_amount: patch.target_amount || 10000,
          current_amount: 0,
          target_date: patch.target_date || null,
          created_at: now.toISOString(),
          is_primary: true,
        });
      }
      const view = goalView(store, userId);
      const pct = Math.round(view.progress * 100);
      const dateLabel = view.targetDate ? ` by ${formatMonthYear(view.targetDate)}` : '';
      return {
        ok: true,
        updated_fields: { goal_target: Number(updated.target_amount), goal_name: updated.name },
        human_summary: `Goal set to ${money(view.targetAmount)}`,
        reply: `${view.name} is now ${money(view.targetAmount)}${dateLabel}. You're ${pct}% there, ${money(
          view.left
        )} to go.`,
        data: view,
      };
    }

    case 'log_expense': {
      const amount = Number(args.amount) || 0;
      if (!amount) {
        return { ok: false, updated_fields: {}, human_summary: 'I need an amount for that expense.' };
      }
      const cat = (args.category && findCategory(store, userId, args.category)) ||
        findCategory(store, userId, args.note) ||
        store.categories(userId).find((c) => c.kind === 'variable');
      const when = args.occurred_at ? new Date(args.occurred_at) : now;
      const tx = store.insertTransaction({
        user_id: userId,
        category_id: cat ? cat.id : null,
        amount,
        note: args.note || 'Logged in chat',
        occurred_at: when.toISOString(),
        source: 'chat',
      });

      if (cat && cat.kind === 'goal') {
        const goal = store.primaryGoal(userId);
        if (goal) {
          store.updateGoal(goal.id, { current_amount: Number(goal.current_amount) + amount });
          const profile = store.profile(userId) || {};
          store.updateProfile(userId, {
            savings_balance: (Number(profile.savings_balance) || 0) + amount,
          });
        }
        const view = goalView(store, userId);
        return {
          ok: true,
          updated_fields: { goal_current: view ? view.currentAmount : amount },
          human_summary: `Added ${money(amount)} to ${cat.name}`,
          reply: view
            ? `Added ${money(amount)} to ${view.name}. You're at ${money(view.currentAmount)} of ${money(
                view.targetAmount
              )}, ${Math.round(view.progress * 100)}% there.`
            : `Added ${money(amount)} to ${cat.name}.`,
          data: { transaction: tx, goal: view },
        };
      }
      const m = computeMonth(store, userId, month, now);
      const row = m.categories.find((c) => c.id === (cat && cat.id));
      const tail = row && row.planned > 0
        ? `That's ${money(row.spent)} on ${row.name}, ${money(Math.max(0, row.left))} ${
            row.left >= 0 ? 'left' : 'over'
          } of the ${money(row.planned)} plan.`
        : `Logged under ${row ? row.name : 'Other'}.`;
      return {
        ok: true,
        updated_fields: { spent: m.spent, safe_to_spend: m.safeToSpend },
        human_summary: `Logged ${money(amount)}${cat ? ` to ${cat.name}` : ''}`,
        reply: `Logged ${money(amount)}${cat ? ` for ${cat.name}` : ''}. ${tail}`,
        data: { transaction: tx, month: m },
      };
    }

    case 'update_income': {
      const income = Number(args.monthly_income) || 0;
      if (!income) {
        return { ok: false, updated_fields: {}, human_summary: 'I need the new income amount.' };
      }
      store.updateProfile(userId, { monthly_income: income });
      const m = computeMonth(store, userId, month, now);
      return {
        ok: true,
        updated_fields: { income, safe_to_spend: m.safeToSpend },
        human_summary: `Income set to ${money(income)}`,
        reply: `Income is now ${money(income)} a month. Safe to spend is ${money(m.safeToSpend)}.`,
        data: m,
      };
    }

    case 'set_budget': {
      const cat = findCategory(store, userId, args.category);
      const planned = Number(args.planned_amount) || 0;
      if (!cat || !planned) {
        return { ok: false, updated_fields: {}, human_summary: 'Tell me the category and the amount.' };
      }
      store.setBudget(userId, month, cat.id, planned);
      store.updateCategory(cat.id, { monthly_budget: planned });
      const m = computeMonth(store, userId, month, now);
      const row = m.categories.find((c) => c.id === cat.id);
      return {
        ok: true,
        updated_fields: { [`budget_${cat.name}`]: planned, safe_to_spend: m.safeToSpend },
        human_summary: `${cat.name} budget set to ${money(planned)}`,
        reply: `${cat.name} budget is now ${money(planned)}. You've spent ${money(row.spent)}, ${
          row.left >= 0 ? `${money(row.left)} left` : `${money(-row.left)} over`
        }.`,
        data: { month: m, category: row },
      };
    }

    case 'get_summary': {
      const m = computeMonth(store, userId, periodMonth(args.period, now), now);
      return {
        ok: true,
        updated_fields: {},
        human_summary: `Summary for ${m.month}`,
        reply: `You've spent ${money(m.spent)} of ${money(m.income)} this month. ${
          m.topCategory ? `${m.topCategory.name} is the biggest at ${money(m.topCategory.amount)}.` : ''
        } That leaves ${money(m.remaining)}, and ${money(m.goalSaved)} is already set aside.`,
        data: m,
      };
    }

    case 'get_spend_by_category': {
      const m = computeMonth(store, userId, periodMonth(args.period, now), now);
      const list = m.donut.slice(0, 5).map((d) => `${d.name} ${money(d.amount)}`);
      const rest = m.donut.slice(5).reduce((a, d) => a + d.amount, 0);
      const goal = goalView(store, userId);
      return {
        ok: true,
        updated_fields: {},
        human_summary: 'Spending by category',
        reply: `${money(m.spent)} so far: ${list.join(', ')}${rest ? `, and ${money(rest)} more` : ''}. ${
          goal && m.goalSaved ? `${money(m.goalSaved)} went to your ${goal.name.toLowerCase()}.` : ''
        }`,
        data: m,
      };
    }

    case 'afford_check': {
      const amount = Number(args.amount) || 0;
      const m = computeMonth(store, userId, month, now);
      const goal = goalView(store, userId);
      const free = m.safeToSpend;
      const after = free - amount;
      const share = free > 0 ? amount / free : 1;
      let verdict;
      let reply;
      if (amount <= 0) {
        return { ok: false, updated_fields: {}, human_summary: 'How much is it?' };
      }
      if (after >= 0 && share <= 0.6) {
        verdict = 'yes';
        reply = `Yes. ${money(amount)} is ${Math.round(share * 100)}% of your ${money(
          free
        )} safe-to-spend, leaving ${money(after)} for the rest of the month.`;
      } else if (after >= 0) {
        verdict = 'tight';
        reply = `It fits, barely. ${money(amount)} is ${Math.round(share * 100)}% of your ${money(
          free
        )} safe-to-spend, leaving ${money(after)} for ${m.daysLeft} days.`;
      } else {
        verdict = 'no';
        reply = `Not this month. Your safe-to-spend is ${money(free)} and ${money(
          amount
        )} would put you ${money(-after)} short.`;
      }
      return {
        ok: true,
        updated_fields: {},
        human_summary: verdict === 'no' ? `Not affordable: ${money(amount)}` : `Affordable: ${money(amount)}`,
        reply,
        data: { verdict, amount, safeToSpend: free, after, goal: goal ? goal.name : null },
      };
    }

    case 'list_goals': {
      const goals = store.goals(userId);
      if (!goals.length) {
        return { ok: true, updated_fields: {}, human_summary: 'No goals yet', reply: 'No goals yet. Set one and I will track it.' };
      }
      const view = goalView(store, userId);
      return {
        ok: true,
        updated_fields: {},
        human_summary: `${goals.length} goal${goals.length > 1 ? 's' : ''}`,
        reply: `${view.name}: ${money(view.currentAmount)} of ${money(view.targetAmount)}, ${Math.round(
          view.progress * 100
        )}% there.`,
        data: goals,
      };
    }

    default:
      return { ok: false, updated_fields: {}, human_summary: `Unknown tool ${name}` };
  }
}

// Helper used by the chat endpoint after a tool ran, so the client gets one
// consistent snapshot back with the reply.
export function stateAfterTool(store, userId, opts) {
  return snapshot(store, userId, opts);
}
