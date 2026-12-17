// The fallback intent router. Same eight tools, no API key, no cost.
// It exists so the demo never depends on a hosted model: when no key is set the
// API sends the text here, and when a key is set the model gets the same tool
// contract and writes its own wording.
import { extractAmount, findAmounts } from './numbers.js';

const HAS = (text, words) => words.some((w) => text.includes(w));

const CUE = {
  goal: ['goal', 'goals', 'target', 'save up', 'saving goal', 'savings goal', 'emergency fund'],
  setVerb: ['set', 'change', 'update', 'make', 'raise', 'increase', 'move', 'put', 'keep'],
  contribute: ['add', 'put', 'contribute', 'top up', 'transfer', 'move'],
  spend: ['spent', 'spend', 'spending', 'paid', 'pay', 'bought', 'buy', 'cost', 'costs', 'bill was'],
  income: ['income', 'salary', 'take home', 'take-home', 'i earn', 'i make', 'i get paid', 'pay is', 'monthly income', 'i get'],
  budget: ['budget', 'budgets', 'plan', 'allocate', 'limit'],
  afford: ['afford', 'should i buy', 'can i buy', 'worth buying', 'ok to spend', 'okay to spend', 'do i have enough for'],
  breakdown: ['where did my money go', 'where did it go', 'where is my money', 'breakdown', 'by category', 'which category', 'what did i spend on', 'where is it going', 'biggest spend', 'biggest expense', 'top spend'],
  summary: ['summary', 'how am i doing', 'how am i', "how's my month", 'how is my month', 'overview', 'status', 'how much is left', 'what is left', "what's left", 'how much do i have', 'safe to spend', 'balance', 'remaining'],
  greeting: ['hi', 'hey', 'hello', 'namaste', 'good morning', 'good evening', 'what can you do', 'help', 'who are you'],
};

function hasAmount(text) {
  return findAmounts(text).length > 0;
}

export function detectIntent(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/\s+/g, ' ').trim()} `;
  const amount = extractAmount(t);
  const has = hasAmount(t);

  const goalWord = HAS(t, CUE.goal);
  const setWord = HAS(t, CUE.setVerb);
  const contribute = HAS(t, CUE.contribute);

  // 1. set goal
  if (goalWord && (setWord || contribute) && has && !HAS(t, CUE.afford)) {
    const isContribution = contribute && !HAS(t, ['set', 'change', 'update', 'raise', 'increase', 'target']);
    if (isContribution) return { intent: 'contribute_goal', amount };
    return { intent: 'set_goal', amount };
  }
  if (goalWord && HAS(t, ['set', 'change', 'update']) && !has) return { intent: 'set_goal', amount: null };

  // 2. log expense
  if (HAS(t, CUE.spend) && has && !HAS(t, CUE.afford)) {
    return { intent: 'log_expense', amount };
  }

  // 3. update income
  if (HAS(t, CUE.income) && has) {
    return { intent: 'update_income', amount };
  }

  // 4. set budget
  if (HAS(t, CUE.budget) && has) {
    return { intent: 'set_budget', amount };
  }

  // 5. afford check
  if (HAS(t, CUE.afford) || (has && /\bshould i\b/.test(t))) {
    return { intent: 'afford_check', amount };
  }

  // 6. spend by category
  if (HAS(t, CUE.breakdown) || (HAS(t, ['spent', 'spending']) && !has)) {
    return { intent: 'spend_by_category', amount: null };
  }

  // 7. summary
  if (HAS(t, CUE.summary)) return { intent: 'summary', amount: null };

  // 8. greeting / help
  const words = t.trim().split(' ');
  if (HAS(t, CUE.greeting) || words.length <= 1) return { intent: 'greeting', amount: null };

  return { intent: 'unknown', amount };
}

function guessCategoryText(text) {
  const lower = String(text || '').toLowerCase();
  const stripped = lower
    .replace(/\d[\d,]*(?:\.\d+)?/g, ' ')
    .replace(/\b(spent|spend|paid|pay|bought|buy|on|for|at|the|a|an|rs|inr|rupees|today|yesterday|just|i|my|of|to|add|set|log|new)\b/g, ' ')
    .replace(/[^a-z& ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped;
}

function cleanNote(text) {
  const lower = String(text || '').toLowerCase();
  const m = lower.match(/\b(?:on|for|at)\s+([a-z0-9 &'-]{3,40})/);
  if (!m) return null;
  const note = m[1].replace(/\b(the|a|an|my)\b/g, '').replace(/\s+/g, ' ').trim();
  return note ? note.charAt(0).toUpperCase() + note.slice(1) : null;
}

// Turn an intent into a tool call. Returns { tool, args } or { reply }.
export function planFromText(store, userId, text, opts = {}) {
  const { intent, amount } = detectIntent(text);
  const categoryText = guessCategoryText(text);

  switch (intent) {
    case 'set_goal':
      return {
        tool: 'set_goal',
        args: amount ? { target_amount: amount } : {},
      };

    case 'contribute_goal': {
      const goal = store.primaryGoal(userId);
      return {
        tool: 'log_expense',
        args: {
          amount: amount || 0,
          category: goal ? goal.name : 'Savings',
          note: goal ? `${goal.name} top-up` : 'Savings top-up',
        },
      };
    }

    case 'log_expense':
      return {
        tool: 'log_expense',
        args: {
          amount: amount || 0,
          category: categoryText || null,
          note: cleanNote(text) || 'Logged in chat',
        },
      };

    case 'update_income':
      return { tool: 'update_income', args: { monthly_income: amount || 0 } };

    case 'set_budget':
      return {
        tool: 'set_budget',
        args: { category: categoryText, planned_amount: amount || 0 },
      };

    case 'afford_check':
      return { tool: 'afford_check', args: { amount: amount || 0, note: cleanNote(text) } };

    case 'spend_by_category':
      return { tool: 'get_spend_by_category', args: { period: 'this_month' } };

    case 'summary':
      return { tool: 'get_summary', args: { period: 'this_month' } };

    case 'greeting':
      return {
        reply:
          "I'm Nemo. Ask me where your money went, log a spend, or check a purchase before you make it.",
        quickReplies: ['Where did my money go?', 'Can I afford a 15,000 phone?', 'Set my savings goal to one lakh'],
      };

    default:
      return {
        reply:
          'I can log a spend, set a goal or budget, check a purchase, or show where your money went. Try one of these.',
        quickReplies: ['Where did my money go?', 'I spent 450 on lunch', 'Can I afford a 15,000 phone?'],
      };
  }
}

export function route(store, userId, text, opts = {}) {
  const plan = planFromText(store, userId, text, opts);
  return { ...plan, intent: detectIntent(text).intent };
}
