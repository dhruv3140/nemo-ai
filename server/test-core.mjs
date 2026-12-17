// Quick checks for the domain rules: the numbers, and the router's phrase list.
import { createMemoryStore } from '../app/src/core/store.js';
import { buildSeed } from '../app/src/core/seed.js';
import { snapshot, computeMonth, buildInsight } from '../app/src/core/dashboard.js';
import { callTool } from '../app/src/core/tools.js';
import { detectIntent, planFromText } from '../app/src/core/router.js';
import { parseStatementCsv, SAMPLE_CSV } from '../app/src/core/statement.js';
import { extractAmount, formatMoney } from '../app/src/core/numbers.js';

const store = createMemoryStore(buildSeed());
const USER = 'user-demo';

const snap = snapshot(store, USER);
console.log('--- snapshot ---');
console.log('income', snap.month.income, 'spent', snap.month.spent, 'goalSaved', snap.month.goalSaved,
  'safe', snap.month.safeToSpend, 'remaining', snap.month.remaining, 'daysLeft', snap.month.daysLeft);
console.log('categories', snap.month.categories.map((c) => `${c.name}:${c.spent}/${c.planned}${c.over ? ' OVER' : ''}`).join(' | '));
console.log('top', snap.month.topCategory);
console.log('goal', snap.goal && { name: snap.goal.name, cur: snap.goal.currentAmount, target: snap.goal.targetAmount, pct: Math.round(snap.goal.progress * 100) });
console.log('insight', snap.insight.title, '|', snap.insight.text);
console.log('recent', snap.recent.length, snap.recent[0]);

console.log('\n--- amounts ---');
for (const t of ['1,00,000', '1 lakh', 'sixty thousand', '50k', '15,000', 'one lakh fifty thousand', '₹2,400', 'twelve hundred', '1.5 lakh']) {
  console.log(t, '=>', extractAmount(t));
}

console.log('\n--- router ---');
const phrases = [
  'Where did my money go?',
  'where did my money go',
  'Set my savings goal to one lakh',
  'set my savings goal to 1,00,000',
  'Can I afford a 15,000 phone?',
  'can i afford a 15000 phone',
  'I spent 450 on lunch',
  'I take home sixty thousand a month',
  'my salary is 75,000',
  'set my food budget to 8000',
  'add 2000 to my emergency fund',
  'how am i doing',
  'how much is left',
  'hi',
  'what can you do',
  'blah blah',
];
for (const p of phrases) {
  const plan = planFromText(store, USER, p);
  let out = '';
  if (plan.tool) {
    const r = callTool(store, USER, plan.tool, plan.args);
    out = `${plan.tool}(${JSON.stringify(plan.args)}) -> ${r.reply}`;
  } else {
    out = `reply: ${plan.reply}`;
  }
  console.log(`[${detectIntent(p).intent}] ${p}\n   ${out}`);
}

console.log('\n--- after mutations ---');
const after = snapshot(store, USER);
console.log('income', after.month.income, 'spent', after.month.spent, 'safe', after.month.safeToSpend, 'goal target', after.goal.targetAmount, 'pct', Math.round(after.goal.progress * 100));

console.log('\n--- statement ---');
const parsed = parseStatementCsv(store, USER, SAMPLE_CSV, 'hdfc.csv');
console.log(parsed.found, parsed.message, parsed.rows.slice(0, 3));
const pdf = parseStatementCsv(store, USER, '', 'statement.pdf');
console.log('pdf:', pdf.message);

console.log('\n--- money format ---');
console.log(formatMoney(60000), formatMoney(2400), formatMoney(1234567), formatMoney(0));
