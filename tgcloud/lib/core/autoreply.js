import { kv } from 'sdk';
import { features } from '../features/index.js';
import { loadSettings } from '../settings/index.js';
import { getChat } from './chats.js';
import { getConnection } from './connections.js';
import { logError } from './log.js';
import { toRequest, variables } from './reply.js';
import { sendAsOwner } from './send.js';
import { getState } from './state.js';
import { inHours, now } from './time.js';

const isPaused = (chat, settings, state) =>
  Boolean(state.pause) || chat.pausedUntil > now() || !settings.get('auto_reply.enabled');

/** Whether a feature may answer this person now. Switching it on for one chat skips the audience. */
function applies({ id, reachesKnown }, chat, settings, ts) {
  const { value: enabled, source } = settings.explain(`${id}.enabled`);
  const schedule = settings.get(`${id}.schedule`);
  if (!enabled || (schedule && !inHours(ts, settings.get('timezone'), schedule))) return false;
  if (source === 'chat') return true;
  const audience = settings.get(`${id}.audience`);
  if (audience === 'known') return chat.known;
  if (chat.known) return audience === 'everyone' && (reachesKnown || settings.get('auto_reply.known'));
  return true;
}

/** Two bots cannot see that they are talking to each other, so every chat has an hourly cap. */
async function withinLimit(chat, settings) {
  return (await kv.incr(`replies:${chat.id}`, 1, { ttl: 3600 })) <= settings.get('auto_reply.max_per_hour');
}

/** Sends at most one automatic reply: from the first feature that has one. */
export async function autoReply(connection, chat, isNew, message) {
  const settings = await loadSettings(connection.ownerId, chat);
  const state = await getState(connection.ownerId);
  if (isPaused(chat, settings, state)) return;
  const context = { connection, chat, isNew, message, settings, state, ts: now() };

  for (const feature of features) {
    if (!feature.automatic || !applies(feature, chat, settings, context.ts)) continue;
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

/** Sends a queued message again. Automatic ones are dropped when the chat was paused meanwhile. */
export async function retrySend({ connectionId, chatRowId, request, attempt, manual }) {
  const connection = await getConnection(connectionId);
  const chat = await getChat(chatRowId);
  if (!connection || chat?.connectionId !== connectionId) return;
  if (!manual) {
    const settings = await loadSettings(connection.ownerId, chat);
    if (isPaused(chat, settings, await getState(connection.ownerId))) return;
  }
  await sendAsOwner(connection, chat, request, { attempt, manual });
}
