// Optional model layer. With no key the router answers; with a key the model
// picks the tool and writes the wording, but it never gets to invent a number:
// any reply whose figures do not appear in the tool result is thrown away and
// the template answer is used instead.
import { TOOL_SPECS } from '../app/src/core/tools.js';
import { formatMoney } from '../app/src/core/numbers.js';

const SYSTEM_PROMPT = [
  'You are Nemo, a personal finance companion for someone in India.',
  'Speak in the second person, plainly, like a friend who happens to be good with money.',
  'Always answer with the real numbers the tools return. Never invent a number.',
  'Keep every reply under 45 words.',
  'Prefer one clear action over a wall of text.',
  'Call exactly one tool per turn when the user wants something changed or measured.',
].join(' ');

export function modelConfig() {
  const gemini = process.env.GEMINI_API_KEY;
  const openai = process.env.OPENAI_API_KEY;
  const grok = process.env.GROK_API_KEY;
  if (gemini) return { provider: 'gemini', key: gemini, model: process.env.NEMO_MODEL || 'gemini-2.5-flash' };
  if (openai) return { provider: 'openai', key: openai, model: process.env.NEMO_MODEL || 'gpt-4o-mini' };
  if (grok) return { provider: 'grok', key: grok, model: process.env.NEMO_MODEL || 'grok-4-fast' };
  return null;
}

function toolSchemaFor(provider) {
  const decls = TOOL_SPECS.map((t) => ({
    name: t.name,
    description: t.description,
    parameters: {
      type: 'object',
      properties: Object.fromEntries(
        Object.entries(t.params).map(([k, v]) => [
          k,
          { type: v.type === 'number' ? 'number' : 'string', description: v.description || '' },
        ])
      ),
      required: Object.entries(t.params)
        .filter(([, v]) => v.required)
        .map(([k]) => k),
    },
  }));
  if (provider === 'gemini') return [{ function_declarations: decls }];
  return decls.map((d) => ({ type: 'function', function: d }));
}

function numbersIn(text) {
  const out = new Set();
  const re = /\d[\d,]*(?:\.\d+)?/g;
  let m;
  while ((m = re.exec(String(text))) !== null) out.add(m[0].replace(/,/g, ''));
  return out;
}

// A model reply is only used when every figure in it also appears in the tool result.
export function replyIsGrounded(reply, toolResult, currency) {
  if (!reply || typeof reply !== 'string') return false;
  const allowed = new Set();
  const add = (n) => {
    if (typeof n === 'number' && isFinite(n)) {
      allowed.add(String(Math.round(n)));
      allowed.add(formatMoney(n, currency, false).replace(/,/g, ''));
    }
  };
  const walk = (v) => {
    if (typeof v === 'number') add(v);
    else if (typeof v === 'string') numbersIn(v).forEach((n) => allowed.add(n));
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(toolResult);
  walk(reply);
  for (const n of numbersIn(reply)) {
    if (!allowed.has(n)) return false;
  }
  return true;
}

export async function planWithModel(text, context = {}) {
  const cfg = modelConfig();
  if (!cfg) return null;

  const currency = context.currency || 'INR';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    if (cfg.provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.model}:generateContent?key=${cfg.key}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text: `${context.preamble || ''}\n\nUser: ${text}` }] }],
          tools: toolSchemaFor('gemini'),
        }),
      });
      const json = await res.json();
      const parts = json?.candidates?.[0]?.content?.parts || [];
      const call = parts.find((p) => p.functionCall)?.functionCall;
      if (!call) return null;
      return { provider: cfg.provider, tool: call.name, args: call.args || {} };
    }

    const base = cfg.provider === 'openai' ? 'https://api.openai.com/v1' : 'https://api.x.ai/v1';
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
      signal: controller.signal,
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `${context.preamble || ''}\n\nUser: ${text}` },
        ],
        tools: toolSchemaFor(cfg.provider),
        tool_choice: 'auto',
        max_tokens: 300,
      }),
    });
    const json = await res.json();
    const call = json?.choices?.[0]?.message?.tool_calls?.[0]?.function;
    if (!call) return null;
    return {
      provider: cfg.provider,
      tool: call.name,
      args: JSON.parse(call.arguments || '{}'),
    };
  } catch (err) {
    return { provider: cfg.provider, error: String(err && err.message) };
  } finally {
    clearTimeout(timer);
  }
}

export { SYSTEM_PROMPT };
