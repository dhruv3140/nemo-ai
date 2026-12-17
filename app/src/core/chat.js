// The chat turn: save the user message, pick a tool (model or router), run it
// against the store, save the tool row and the assistant reply, and hand back a
// fresh snapshot so the dashboard and the chat can never drift apart.
import { route } from './router.js';
import { callTool } from './tools.js';
import { snapshot } from './dashboard.js';
import { formatMoney } from './numbers.js';

const QUICK = ['Where did my money go?', 'Can I afford a 15,000 phone?', 'Set my savings goal to one lakh'];

function titleFrom(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t) return 'New chat';
  return t.length > 42 ? `${t.slice(0, 42)}…` : t;
}

export function ensureConversation(store, userId, conversationId) {
  if (conversationId) {
    const existing = store.conversation(conversationId);
    if (existing) return existing;
  }
  return store.createConversation(userId, 'New chat');
}

export function handleChat(store, userId, text, opts = {}) {
  const now = opts.now ? new Date(opts.now) : new Date();
  const conv = ensureConversation(store, userId, opts.conversationId);
  const isFirst = store.messages(userId, conv.id).length === 0;

  store.insertMessage({
    user_id: userId,
    conversation_id: conv.id,
    role: 'user',
    content: String(text || ''),
    created_at: now.toISOString(),
  });

  const plan = opts.plan && opts.plan.tool ? { ...route(store, userId, text, { now }), ...opts.plan } : route(store, userId, text, { now });
  let reply = '';
  let tool = null;
  let quickReplies = null;

  if (plan.tool) {
    const result = callTool(store, userId, plan.tool, plan.args, { now });
    tool = {
      name: plan.tool,
      ok: result.ok,
      human_summary: result.human_summary,
      updated_fields: result.updated_fields || {},
    };
    reply = result.reply || result.human_summary;
    store.insertMessage({
      user_id: userId,
      conversation_id: conv.id,
      role: 'tool',
      content: result.human_summary,
      tool_name: plan.tool,
      tool_payload_json: JSON.stringify({ args: plan.args, updated_fields: result.updated_fields || {} }),
      created_at: new Date(now.getTime() + 1).toISOString(),
    });
    if (!result.ok) quickReplies = QUICK;
  } else {
    reply = plan.reply;
    quickReplies = plan.quickReplies || null;
  }

  if (opts.modelReply) {
    reply = opts.modelReply;
  }

  const assistant = store.insertMessage({
    user_id: userId,
    conversation_id: conv.id,
    role: 'assistant',
    content: reply,
    tool_name: tool ? tool.name : null,
    tool_payload_json: tool ? JSON.stringify(tool.updated_fields) : null,
    created_at: new Date(now.getTime() + 2).toISOString(),
  });

  store.touchConversation(conv.id, isFirst ? titleFrom(text) : null);

  return {
    conversationId: conv.id,
    message: {
      id: assistant.id,
      role: 'assistant',
      content: reply,
      tool,
      createdAt: assistant.created_at,
    },
    quickReplies: quickReplies || QUICK,
    snapshot: snapshot(store, userId, { now }),
  };
}

export function messagesFor(store, userId, conversationId) {
  const currency = (store.user(userId) || {}).currency || 'INR';
  return store
    .messages(userId, conversationId)
    .filter((m) => m.role !== 'tool')
    .map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      toolName: m.tool_name,
      createdAt: m.created_at,
    }));
}

export { QUICK as QUICK_PROMPTS, formatMoney };
