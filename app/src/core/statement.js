// CSV bank statement parsing. One case done properly: date, description, amount.
// A PDF is accepted and honestly parked for the next sync instead of faking OCR.
import { findCategory } from './tools.js';

const HEADER_ALIASES = {
  date: ['date', 'txn date', 'transaction date', 'value date', 'posted'],
  description: ['description', 'narration', 'particulars', 'details', 'merchant', 'note'],
  amount: ['amount', 'value', 'debit', 'withdrawal', 'amount (inr)', 'amt'],
};

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (ch === ',' && !quoted) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

function parseDate(raw) {
  const s = String(raw || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (m) {
    const year = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    return new Date(year, Number(m[2]) - 1, Number(m[1]));
  }
  m = s.match(/^(\d{1,2})[- ]([A-Za-z]{3,})[- ](\d{2,4})/);
  if (m) {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const idx = months.indexOf(m[2].slice(0, 3).toLowerCase());
    const year = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    if (idx >= 0) return new Date(year, idx, Number(m[1]));
  }
  return null;
}

function parseAmount(raw) {
  const s = String(raw || '').replace(/[₹$,\s]/g, '');
  if (!s) return null;
  const m = s.match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const value = parseFloat(m[0]);
  return isFinite(value) ? Math.abs(value) : null;
}

export function parseStatementCsv(store, userId, csv, filename = 'statement.csv') {
  if (/\.pdf$/i.test(filename)) {
    return {
      ok: true,
      kind: 'pdf',
      found: 0,
      rows: [],
      message: "PDF received. I'll read it on the next sync and ask you to confirm what I find.",
    };
  }

  const lines = String(csv || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { ok: false, kind: 'csv', found: 0, rows: [], message: "I couldn't find any rows in that file." };
  }

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const col = (keys) => {
    for (const key of keys) {
      const i = header.findIndex((h) => h === key || h.includes(key));
      if (i >= 0) return i;
    }
    return -1;
  };
  const dateCol = col(HEADER_ALIASES.date);
  const descCol = col(HEADER_ALIASES.description);
  const amountCol = col(HEADER_ALIASES.amount);

  if (dateCol < 0 || descCol < 0 || amountCol < 0) {
    return {
      ok: false,
      kind: 'csv',
      found: 0,
      rows: [],
      message: 'That file needs date, description and amount columns.',
    };
  }

  const rows = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const date = parseDate(cells[dateCol]);
    const amount = parseAmount(cells[amountCol]);
    const description = cells[descCol] || 'Transaction';
    if (!date || !amount) continue;
    const category = findCategory(store, userId, description);
    rows.push({
      date: date.toISOString(),
      description,
      amount,
      categoryId: category ? category.id : null,
      categoryName: category ? category.name : 'Other',
    });
  }

  rows.sort((a, b) => (a.date < b.date ? 1 : -1));
  return {
    ok: rows.length > 0,
    kind: 'csv',
    found: rows.length,
    rows,
    message: rows.length
      ? `Found ${rows.length} transactions. Check the categories and I'll add them.`
      : "I couldn't read any transactions from that file.",
  };
}

export const SAMPLE_CSV = `date,description,amount
2026-12-02,Swiggy order,540
2026-12-03,Uber ride,220
2026-12-04,Big Bazaar groceries,1320
2026-12-05,Netflix subscription,199
2026-12-06,Amazon order,899
2026-12-07,Petrol pump,800
2026-12-08,Cafe coffee,180
2026-12-09,Metro card recharge,300
2026-12-10,Electricity bill,1450
2026-12-11,Myntra order,1250
2026-12-12,Auto fare,90
2026-12-13,Dominos pizza,420
2026-12-14,Pharmacy,260
2026-12-15,Grocery store,760
2026-12-16,Gym membership,1500`;
