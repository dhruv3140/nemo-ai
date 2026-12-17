// Voice slot filling for onboarding. Same parser as the chat, scoped to the
// three fields the brief keeps: income, expenses, goal.
import { extractAmount, findAmounts } from './numbers.js';

const CATEGORY_WORDS = {
  Rent: ['rent', 'pg', 'hostel'],
  'Bills & EMI': ['bill', 'bills', 'electricity', 'wifi', 'internet', 'recharge', 'emi', 'loan'],
  Food: ['food', 'eat', 'eating', 'groceries', 'grocery', 'lunch', 'dinner'],
  Transport: ['transport', 'travel', 'uber', 'ola', 'cab', 'petrol', 'metro', 'bus'],
  Shopping: ['shopping', 'clothes', 'amazon', 'flipkart', 'shopping'],
};

export function parseIncome(text) {
  return extractAmount(text);
}

// "food is seven thousand and transport three thousand"
export function parseExpenses(text) {
  const lower = String(text || '').toLowerCase();
  const parts = lower.split(/\band\b|,|;/).map((p) => p.trim()).filter(Boolean);
  const found = [];
  for (const part of parts) {
    const amount = extractAmount(part);
    if (!amount) continue;
    let matched = null;
    for (const [name, words] of Object.entries(CATEGORY_WORDS)) {
      if (words.some((w) => part.includes(w))) {
        matched = name;
        break;
      }
    }
    if (matched) found.push({ name: matched, amount });
  }
  if (!found.length) {
    const amount = extractAmount(lower);
    if (amount) return { total: amount, items: [] };
  }
  return { items: found, total: found.reduce((a, f) => a + f.amount, 0) };
}

// "I want to save one lakh for an emergency fund by June"
export function parseGoal(text) {
  const lower = String(text || '').toLowerCase();
  const amounts = findAmounts(lower);
  const target = amounts.length ? amounts.reduce((a, b) => (b.value > a.value ? b : a)).value : null;
  let name = null;
  if (/emergency/.test(lower)) name = 'Emergency fund';
  else if (/laptop|macbook/.test(lower)) name = 'New laptop';
  else if (/bike|car|scooter/.test(lower)) name = 'Vehicle';
  else if (/trip|travel|goa|europe/.test(lower)) name = 'Trip';
  else if (/course|masters|college/.test(lower)) name = 'Course';
  else if (/phone/.test(lower)) name = 'New phone';
  const monthMatch = lower.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{4})?/);
  let date = null;
  if (monthMatch) {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const idx = months.indexOf(monthMatch[1]);
    const now = new Date();
    let year = monthMatch[2] ? Number(monthMatch[2]) : now.getFullYear();
    if (!monthMatch[2] && idx < now.getMonth()) year += 1;
    date = new Date(year, idx + 1, 0);
  } else if (/(year|twelve months|12 months)/.test(lower)) {
    const now = new Date();
    date = new Date(now.getFullYear() + 1, now.getMonth(), 0);
  }
  return { target, name, date: date ? date.toISOString().slice(0, 10) : null };
}
