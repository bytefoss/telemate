import { kv } from 'sdk';
import { features } from '../features/index.js';
import { languageOf } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';
import { queueAnswer } from './ai.js';
import { bookingMenu } from './bookings.js';
import { getChat, updateChat } from './chats.js';
import { getConnection } from './connections.js';
import { logError } from './log.js';
import { findNotes } from './notes.js';
import { notifyOwner } from './notify.js';
import { toRequest, variables } from './reply.js';
import { sendAsOwner } from './send.js';
import { count } from './stats.js';
import { getState } from './state.js';
import { inHours, now } from './time.js';
import { continueFlow } from './work.js';

export const isPaused = (chat, settings, state) =>
  Boolean(state.pause) || chat.pausedUntil > now() || !settings.get('auto_reply.enabled');

/** Whether a feature may answer this person now. Switching it on for one chat skips the audience. */
function applies({ id, reachesKnown, strangers }, chat, settings, ts) {
  const { value: enabled, source } = settings.explain(`${id}.enabled`);
  const schedule = settings.get(`${id}.schedule`);
  if (!enabled || (schedule && !inHours(ts, settings.get('timezone'), schedule))) return false;
  if (source === 'chat') return true;
  const tags = strangers ? [] : settings.get(`${id}.tags`);
  if (tags.length && !tags.some((tag) => chat.tags?.includes(tag.toLowerCase()))) return false;
  const audience = strangers ? 'strangers' : settings.get(`${id}.audience`);
  if (audience === 'known') return chat.known;
  if (chat.known) return audience === 'everyone' && (reachesKnown || settings.get('auto_reply.known'));
  return true;
}

/** Two bots cannot see that they are talking to each other, so every chat has an hourly cap. */
export async function withinLimit(chat, settings) {
  return (await kv.incr(`replies:${chat.id}`, 1, { ttl: 3600 })) <= settings.get('auto_reply.max_per_hour');
}

/** Sends at most one automatic reply: from the first feature that has one. */
export async function autoReply({ connection, chat, isNew, message, settings }) {
  const state = await getState(connection.ownerId);
  const context = {
    connection, chat, isNew, message, settings, state, ts: now(), lang: languageOf(settings, chat),
    notify: (text, extra) => notifyOwner(connection, text, extra),
    bookingMenu: () => bookingMenu(context),
    askAi: () => queueAnswer(chat, message),
    findNotes: () => findNotes(connection.ownerId),
    update: async (values) => { context.chat = await updateChat(context.chat, values); },
    applies: (id) => applies(features.find((f) => f.id === id), context.chat, settings, context.ts),
  };

  let only;
  for (const feature of features) {
    if (!feature.watch || !settings.get(`${feature.id}.enabled`)) continue;
    try {
      const plan = await feature.watch(context);
      if (plan) only = { id: feature.id, plan: () => plan };
    } catch (error) {
      logError(`feature ${feature.id}`, error);
    }
  }
  if (isPaused(chat, settings, state)) return;

  // An open form comes before everything else, because this message is probably an answer.
  const flow = { id: 'flow', plan: () => continueFlow(context, { text: message.text ?? '' }) };
  const candidates = only ? [only] : [flow, ...features.filter((f) => f.automatic && context.applies(f.id))];
  for (const feature of candidates) {
    try {
      const plan = await feature.plan(context);
      if (!plan) continue;
      const { key, seconds } = plan.cooldown ?? {};
      if (seconds && !(await kv.add(key, 1, { ttl: seconds }))) continue;
      if (!(await withinLimit(chat, settings))) return;
      if (await sendAsOwner(connection, chat, toRequest(plan.reply, { ...variables(context), ...plan.vars }))) {
        if (plan.after) await context.update(plan.after);
        await count(connection.ownerId, settings, 'replies');
        await count(connection.ownerId, settings, plan.counts ?? `feature:${feature.id}`);
        return;
      }
      if (seconds) await kv.delete(key);
    } catch (error) {
      logError(`feature ${feature.id}`, error);
    }
  }
}

/** Sends a queued message again. Automatic ones are dropped when the chat was paused meanwhile. */
export async function retrySend({ connectionId, chatRowId, request, attempt, manual, deleteAfter }) {
  const connection = await getConnection(connectionId);
  const chat = await getChat(chatRowId);
  if (!connection || chat?.connectionId !== connectionId) return;
  if (!manual) {
    const settings = await loadSettings(connection.ownerId, chat);
    if (isPaused(chat, settings, await getState(connection.ownerId))) return;
  }
  await sendAsOwner(connection, chat, request, { attempt, manual, deleteAfter });
}

/** Someone pressed a FAQ button. Only the person of that chat gets an answer, and only a public one. */
export async function answerFaq(from, data) {
  const [chatRowId, noteId] = data.split(':').map(Number);
  const chat = await getChat(chatRowId);
  if (chat?.chatId !== from.id || chat.ignored) return;
  const connection = await getConnection(chat.connectionId);
  if (!connection) return;
  const settings = await loadSettings(connection.ownerId, chat);
  const note = (await findNotes(connection.ownerId)).find((n) => n.id === noteId && n.faq);
  if (!note || !settings.get('faq.enabled') || !(await withinLimit(chat, settings))) return;
  const vars = variables({ connection, message: { chat: from }, settings, state: await getState(connection.ownerId) });
  await sendAsOwner(connection, chat, toRequest(note.reply, vars));
}
