import { kv } from 'sdk';
import away from '../features/away.js';
import keywords from '../features/keywords.js';
import welcome from '../features/welcome.js';
import { loadSettings } from '../settings/index.js';
import { getChat } from './chats.js';
import { getConnection } from './connections.js';
import { logError } from './log.js';
import { toRequest, variables } from './reply.js';
import { sendAsOwner } from './send.js';
import { getState } from './state.js';
import { now } from './time.js';

// At most one automatic reply per message: the first feature that has one.
const FEATURES = [keywords, away, welcome];

const isPaused = (chat, settings, state) =>
  Boolean(state.pause) || chat.pausedUntil > now() || !settings.get('auto_reply.enabled');

/** Two bots cannot see that they are talking to each other, so every chat has an hourly cap. */
async function withinLimit(chat, settings) {
  return (await kv.incr(`replies:${chat.id}`, 1, { ttl: 3600 })) <= settings.get('auto_reply.max_per_hour');
}

export async function autoReply(connection, chat, isNew, message) {
  const settings = await loadSettings(connection.ownerId, chat);
  const state = await getState(connection.ownerId);
  if (isPaused(chat, settings, state)) return;
  const context = { connection, chat, isNew, message, settings, state, ts: now() };

  for (const feature of FEATURES) {
    if (!settings.get(`${feature.id}.enabled`)) continue;
    if (chat.known && !feature.reachesKnown && !settings.get('auto_reply.known')) continue;
    try {
      const plan = feature.plan(context);
      if (!plan) continue;
      const { key, seconds } = plan.cooldown ?? {};
      if (seconds && !(await kv.add(key, 1, { ttl: seconds }))) continue;
      if (!(await withinLimit(chat, settings))) return;
      if (await sendAsOwner(connection, chat, toRequest(plan.reply, variables(context)))) return;
      if (seconds) await kv.delete(key);
    } catch (error) {
      logError(`feature ${feature.id}`, error);
    }
  }
}

/** Runs a queued reply again, unless the chat was paused or the bot disconnected meanwhile. */
export async function retryAutoReply({ connectionId, chatRowId, request, attempt }) {
  const connection = await getConnection(connectionId);
  const chat = await getChat(chatRowId);
  if (!connection || chat?.connectionId !== connectionId) return;
  const settings = await loadSettings(connection.ownerId, chat);
  if (isPaused(chat, settings, await getState(connection.ownerId))) return;
  await sendAsOwner(connection, chat, request, attempt);
}
