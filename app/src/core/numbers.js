// Amount parsing and Indian formatting. Shared by the API and the app so the
// chat, the dashboard and the video all speak the same numbers.

const ONES = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};

const TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};

const SCALES = {
  hundred: 100,
  thousand: 1000, k: 1000,
  lakh: 100000, lakhs: 100000, lac: 100000, lacs: 100000,
  crore: 10000000, cr: 10000000, crores: 10000000,
};

const DIGIT_RE = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|lac|lacs|crore|cr|crores)?/;

// Turn a run of number words into a value: "one lakh fifty thousand" -> 150000
export function parseNumberWords(words) {
  let total = 0;
  let current = 0;
  let seen = false;
  for (const w of words) {
    if (w === 'and' || w === 'a' || w === 'an') continue;
    if (w in ONES) {
      current += ONES[w];
      seen = true;
    } else if (w in TENS) {
      current += TENS[w];
      seen = true;
    } else if (w in SCALES) {
      const scale = SCALES[w];
      if (scale === 100) {
        current = (current || 1) * 100;
      } else {
        total += (current || 1) * scale;
        current = 0;
      }
      seen = true;
    } else if (/^\d+$/.test(w)) {
      current += parseInt(w, 10);
      seen = true;
    } else {
      break;
    }
  }
  if (!seen) return null;
  return total + current;
}

function applyUnit(value, unit) {
  if (!unit) return value;
  const scale = SCALES[unit];
  return scale ? value * scale : value;
}

// Every amount mentioned in a phrase, in order.
export function findAmounts(text) {
  const out = [];
  const lower = String(text || '')
    .toLowerCase()
    .replace(/[₹]/g, ' ')
    .replace(/\brs\.?\b|\brupees?\b|\binr\b/g, ' ');

  const digitRe = new RegExp(DIGIT_RE.source, 'g');
  let m;
  while ((m = digitRe.exec(lower)) !== null) {
    const raw = m[1].replace(/,/g, '');
    const value = applyUnit(parseFloat(raw), m[2]);
    if (isFinite(value) && value > 0) {
      out.push({ value: Math.round(value), raw: m[0].trim(), index: m.index, kind: 'digit' });
    }
  }

  // Word numbers. Scan runs of number words so "sixty thousand a month" works.
  const tokens = lower.split(/[^a-z0-9]+/).filter(Boolean);
  const wordKeys = new Set([...Object.keys(ONES), ...Object.keys(TENS), ...Object.keys(SCALES), 'and']);
  let run = [];
  const flush = () => {
    if (!run.length) return;
    const value = parseNumberWords(run);
    if (value && value > 0) out.push({ value: Math.round(value), raw: run.join(' '), index: -1, kind: 'word' });
    run = [];
  };
  for (const t of tokens) {
    if (wordKeys.has(t)) run.push(t);
    else flush();
  }
  flush();

  out.sort((a, b) => (a.index < 0 ? 1 : b.index < 0 ? -1 : a.index - b.index));
  return out;
}

// The single most likely amount in a phrase.
export function extractAmount(text) {
  const all = findAmounts(text);
  if (!all.length) return null;
  // Prefer the largest, since "one lakh" beats a stray "one" in the same phrase.
  const best = all.reduce((a, b) => (b.value > a.value ? b : a));
  return best.value;
}

// 1234567 -> "12,34,567"
export function groupIndian(n) {
  const value = Math.round(Math.abs(Number(n) || 0));
  const s = String(value);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3);
  return rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3;
}

const SYMBOLS = { INR: '\u20b9', USD: '$', EUR: '\u20ac', GBP: '\u00a3' };

export function symbolFor(currency) {
  return SYMBOLS[currency] || '\u20b9';
}

// "1,00,000" for INR, "1,000,000" otherwise. No decimals unless there are paise.
export function formatMoney(n, currency = 'INR', withSymbol = true) {
  const num = Number(n) || 0;
  const rounded = Math.round(num * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.005;
  let body;
  if (currency === 'INR') {
    const [whole, frac] = String(rounded).split('.');
    body = groupIndian(whole) + (frac && !isInt ? '.' + frac.slice(0, 2) : '');
  } else {
    body = rounded.toLocaleString('en-US', {
      minimumFractionDigits: isInt ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }
  return withSymbol ? `${symbolFor(currency)}${body}` : body;
}

// Spoken form for the voice replies: "sixty thousand".
export function spokenMoney(n) {
  const v = Math.round(Number(n) || 0);
  if (v >= 10000000) return `${strip(v / 10000000)} crore`;
  if (v >= 100000) return `${strip(v / 100000)} lakh`;
  if (v >= 1000) return `${strip(v / 1000)} thousand`;
  return String(v);
}

function strip(n) {
  const r = Math.round(n * 100) / 100;
  return String(r);
}

export function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function daysInMonth(date) {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

export function formatDayMonth(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatMonthYear(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
