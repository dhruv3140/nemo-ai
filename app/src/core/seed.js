// Demo seed: one user, income 60,000, five categories, ~24 transactions spread
// across the current month, one goal. Dates are generated relative to today so
// the demo always lands in the live month.
import { monthKey } from './numbers.js';

export const SEED_USER_ID = 'user-demo';

function at(year, monthIndex, day, hour = 11, minute = 0) {
  return new Date(year, monthIndex, day, hour, minute, 0).toISOString();
}

export function buildSeed(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = now.getDate();
  const day = (d) => at(y, m, Math.min(d, today));

  const categories = [
    { id: 'cat-rent', user_id: SEED_USER_ID, name: 'Rent', kind: 'fixed', icon: 'home', monthly_budget: 4500 },
    { id: 'cat-bills', user_id: SEED_USER_ID, name: 'Bills & EMI', kind: 'fixed', icon: 'receipt', monthly_budget: 3000 },
    { id: 'cat-food', user_id: SEED_USER_ID, name: 'Food', kind: 'variable', icon: 'bowl', monthly_budget: 7000 },
    { id: 'cat-transport', user_id: SEED_USER_ID, name: 'Transport', kind: 'variable', icon: 'car', monthly_budget: 3000 },
    { id: 'cat-shopping', user_id: SEED_USER_ID, name: 'Shopping', kind: 'variable', icon: 'bag', monthly_budget: 4000 },
    { id: 'cat-goal', user_id: SEED_USER_ID, name: 'Emergency fund', kind: 'goal', icon: 'target', monthly_budget: 12000 },
  ];

  const rows = [
    // Rent, bills
    [1, 'cat-rent', 4500, 'Rent share', 'manual'],
    [2, 'cat-bills', 1400, 'Electricity', 'manual'],
    [4, 'cat-bills', 700, 'Wifi', 'manual'],
    [6, 'cat-bills', 500, 'Phone recharge', 'manual'],
    // Food 6,200
    [3, 'cat-food', 180, 'Lunch at work', 'manual'],
    [4, 'cat-food', 1240, 'Groceries', 'manual'],
    [6, 'cat-food', 90, 'Chai and snacks', 'manual'],
    [8, 'cat-food', 620, 'Dinner out', 'manual'],
    [10, 'cat-food', 980, 'Groceries', 'manual'],
    [11, 'cat-food', 160, 'Lunch', 'manual'],
    [13, 'cat-food', 450, 'Swiggy order', 'statement'],
    [15, 'cat-food', 1180, 'Groceries', 'statement'],
    [16, 'cat-food', 240, 'Coffee', 'manual'],
    [17, 'cat-food', 1060, 'Weekend dinner', 'statement'],
    // Transport 3,300
    [3, 'cat-transport', 90, 'Auto to office', 'manual'],
    [5, 'cat-transport', 500, 'Metro card', 'manual'],
    [9, 'cat-transport', 340, 'Uber', 'statement'],
    [12, 'cat-transport', 1600, 'Petrol', 'manual'],
    [14, 'cat-transport', 120, 'Auto', 'manual'],
    [16, 'cat-transport', 650, 'Uber to airport road', 'statement'],
    // Shopping 2,800
    [4, 'cat-shopping', 1800, 'Headphones', 'manual'],
    [10, 'cat-shopping', 450, 'T-shirt', 'statement'],
    [15, 'cat-shopping', 550, 'Phone case', 'manual'],
    // Goal contribution this month
    [1, 'cat-goal', 18000, 'Emergency fund top-up', 'manual'],
  ];

  const transactions = rows.map(([d, cat, amount, note, source], i) => ({
    id: `txn-seed-${i + 1}`,
    user_id: SEED_USER_ID,
    category_id: cat,
    amount,
    note,
    occurred_at: day(d),
    source,
  }));

  const month = monthKey(now);
  const budgets = categories
    .filter((c) => c.kind !== 'goal')
    .map((c, i) => ({
      id: `bud-${i + 1}`,
      user_id: SEED_USER_ID,
      month,
      category_id: c.id,
      planned_amount: c.monthly_budget,
    }));

  return {
    users: [
      {
        id: SEED_USER_ID,
        name: 'Dhruv',
        email: 'dhruvsinghal166@gmail.com',
        currency: 'INR',
        auth_provider: 'email',
        created_at: new Date(y, m - 2, 12).toISOString(),
      },
    ],
    profiles: [
      {
        user_id: SEED_USER_ID,
        monthly_income: 60000,
        payday_day: 1,
        savings_balance: 24000,
        monthly_goal_saving: 18000,
        onboarded_at: null,
      },
    ],
    categories,
    transactions,
    goals: [
      {
        id: 'goal-1',
        user_id: SEED_USER_ID,
        name: 'Emergency fund',
        target_amount: 60000,
        current_amount: 24000,
        target_date: `${y + 1}-06-30`,
        created_at: new Date(y, m - 2, 12).toISOString(),
        is_primary: true,
      },
    ],
    budgets,
    messages: [],
    conversations: [],
    insights: [],
    settings: [
      { user_id: SEED_USER_ID, notifications: true, character_on: true, weekly_letter: true },
    ],
  };
}

// Onboarding writes over the seed so a fresh run always starts from a clean picture.
export function blankUser(name, email, currency = 'INR') {
  const now = new Date().toISOString();
  return {
    user: {
      id: SEED_USER_ID,
      name,
      email,
      currency,
      auth_provider: 'email',
      created_at: now,
    },
    profile: {
      user_id: SEED_USER_ID,
      monthly_income: 0,
      payday_day: 1,
      savings_balance: 0,
      monthly_goal_saving: 0,
      onboarded_at: null,
    },
  };
}
