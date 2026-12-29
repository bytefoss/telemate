import { kv } from 'sdk';
import { getChat } from '../core/chats.js';
import { getConnection } from '../core/connections.js';
import { addJob, cancelSend, scheduledSends } from '../core/jobs.js';
import { publicLink } from '../core/links.js';
import { recentMessages } from '../core/messages.js';
import { formatted, plain } from '../core/rich.js';
import { deleteAsOwner } from '../core/send.js';
import { formatMoment, now, parseDuration, parseWhen } from '../core/time.js';
import { t } from '../locales/index.js';
import { findPlace } from '../services/index.js';

const MAX_DELETE = 100; // Telegram's limit for one call
const canDelete = (connection) => connection.rights.can_delete_all_messages;
const needsDelete = () => ({ error: t('missing_right', { right: t('right.can_delete_all_messages') }) });

// --- later ------------------------------------------------------------------
export const schedule = {
  name: 'schedule', target: 'optional', quiet: true,
  async run({ ownerId, chat, args, message, settings, usage }) {
    const timeZone = settings.get('timezone');
    if (args.toLowerCase() === 'list') {
      const lines = [];
      for (const job of (await scheduledSends(ownerId)).slice(0, 30)) {
        const person = await getChat(job.chatId);
        lines.push(`${job.id}. ${formatMoment(job.runAt, timeZone)}${job.daily ? ` (${t('daily')})` : ''}, ${person?.name}: ${plain(job.payload.text).slice(0, 60)}`);
      }
      return { text: lines.length ? `${t('scheduled')}\n${lines.join('\n')}\n\n${t('scheduled_cancel')}` : t('nothing_scheduled') };
    }
    const [, number] = /^cancel\s+(\d+)$/i.exec(args) ?? [];
    if (number) {
      return (await cancelSend(ownerId, Number(number))) ? { text: t('schedule_cancelled', { number }) } : { error: t('no_schedule', { number }) };
    }
    if (!chat) return { error: t('needs_person', { usage }) };
    const plan = parseWhen(args, now(), timeZone);
    if (!plan || plan.text.length > 4096) return { error: usage };
    await addJob({ ownerId, chatId: chat.id, kind: 'send', runAt: plan.runAt, daily: plan.daily, payload: { text: formatted(message, args, plan.text) } });
    return { text: t(plan.daily ? 'scheduled_daily' : 'scheduled_once', { name: chat.name, time: formatMoment(plan.runAt, timeZone) }) };
  },
};
export const sdm = {
  name: 'sdm', target: 'required', sends: true,
  run({ connection, args, message, usage }) {
    const [, time, text] = /^(\S+)\s+([\s\S]+)$/.exec(args) ?? [];
    const seconds = parseDuration(time);
    if (!seconds || seconds > 47 * 3600) return { error: usage };
    return canDelete(connection) ? { text: formatted(message, args, text), deleteAfter: seconds } : needsDelete();
  },
};

// --- deleting ---------------------------------------------------------------
export const del = {
  name: 'del', where: 'chat', quiet: true,
  async run({ connection, chat, replied }) {
    if (!replied) return { error: t('needs_reply') };
    if (!canDelete(connection)) return needsDelete();
    return (await deleteAsOwner(connection, chat, [replied.message_id])) ? {} : { error: t('delete_refused') };
  },
};

/** One message goes at once; more are shown to the owner first. */
async function deleteMany({ connection, chat, message }, ids) {
  if (!ids.length) return { error: t('nothing_to_delete') };
  if (ids.length === 1) return (await deleteAsOwner(connection, chat, ids)) ? {} : { error: t('delete_refused') };
  const token = `${chat.id}:${message.message_id}`;
  await kv.set(`purge:${token}`, ids, { ttl: 600 });
  const button = (key, data) => [{ text: t(key, { count: ids.length }), callback_data: `purge:${data}:${token}` }];
  return {
    text: t('purge_confirm', { count: ids.length, name: chat.name }),
    reply_markup: { inline_keyboard: [button('button_delete_count', 'yes'), button('button_keep', 'no')] },
  };
}
export const purge = {
  name: 'purge', where: 'chat', quiet: true,
  async run(context) {
    const { connection, chat, message, replied } = context;
    if (!replied) return { error: t('needs_reply') };
    if (!canDelete(connection)) return needsDelete();
    const ids = await recentMessages(chat, { from: replied.message_id, before: message.message_id, limit: MAX_DELETE });
    return deleteMany(context, ids);
  },
};
export const purgeme = {
  name: 'purgeme', where: 'chat', quiet: true,
  async run(context) {
    const { connection, chat, message, args, usage } = context;
    const count = /^\d{1,3}$/.test(args) ? Number(args) : 0;
    if (!count || count > MAX_DELETE) return { error: usage };
    if (!canDelete(connection)) return needsDelete();
    return deleteMany(context, await recentMessages(chat, { before: message.message_id, mine: true, limit: count }));
  },
};

/** The owner answered a delete question. The stored list is used once, so a second press does nothing. */
export async function onPurgePress(ownerId, data) {
  const [answer, chatRowId, messageId] = data.split(':');
  const chat = await getChat(Number(chatRowId));
  const connection = chat && (await getConnection(chat.connectionId));
  if (connection?.ownerId !== ownerId) return null;
  const key = `purge:${chat.id}:${Number(messageId)}`;
  const ids = await kv.get(key);
  if (!ids || !(await kv.delete(key))) return { text: t('purge_expired') };
  if (answer !== 'yes') return { text: t('purge_kept') };
  if (!canDelete(connection)) return { text: needsDelete().error };
  return { text: (await deleteAsOwner(connection, chat, ids)) ? t('purged', { count: ids.length, name: chat.name }) : t('delete_refused') };
}

// --- editing and sending ----------------------------------------------------
export const sed = {
  name: 'sed', where: 'chat', sends: true,
  run({ ownerId, args, replied, usage }) {
    const [, from, to] = /^([^/]+)\/([^/]*)\/?$/.exec(args) ?? [];
    if (!from) return { error: usage };
    if (replied?.from?.id !== ownerId || !replied.text) return { error: t('sed_own') };
    const text = replied.text.replaceAll(from, () => to);
    if (text === replied.text || !text.trim()) return { error: t('sed_nothing', { from }) };
    return { request: { method: 'editMessageText', params: { message_id: replied.message_id, text: text.slice(0, 4096) } } };
  },
};
const parts = (args) => args.split('|').map((part) => part.trim()).filter(Boolean);

export const poll = {
  name: 'poll', target: 'optional', sends: true,
  run({ args, usage }) {
    const [question, ...options] = parts(args);
    const fits = question?.length <= 300 && options.length >= 2 && options.length <= 12 && options.every((o) => o.length <= 100);
    return fits ? { request: { method: 'sendPoll', params: { question, options: options.map((text) => ({ text })) } } } : { error: usage };
  },
};
export const button = {
  name: 'button', target: 'optional', sends: true,
  run({ args, message, usage }) {
    const [text, ...rest] = parts(args);
    const buttons = rest.map((part) => {
      const [, label, url] = /^(.{1,64}?)\s+(\S+)$/.exec(part) ?? [];
      return publicLink(url ?? '') && [{ text: label, url }];
    });
    return buttons.length && buttons.every(Boolean) ? { reply: { text: formatted(message, args, text), buttons } } : { error: usage };
  },
};
export const location = {
  name: 'location', target: 'optional', sends: true, slow: true,
  async run({ args, settings, usage }) {
    if (!args) return { error: usage };
    const [, lat, long] = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(args) ?? [];
    if (lat && (Math.abs(lat) > 90 || Math.abs(long) > 180)) return { error: usage };
    const place = lat ? { latitude: Number(lat), longitude: Number(long) } : await findPlace(args, settings.get('information.daily_limit'));
    return { request: { method: 'sendLocation', params: { latitude: place.latitude, longitude: place.longitude } } };
  },
};

const game = (name, emoji) => ({
  name, target: 'optional', sends: true,
  run: () => ({ request: { method: 'sendDice', params: { emoji } } }),
});
export const games = [
  game('dice', '🎲'), game('dart', '🎯'), game('basketball', '🏀'), game('football', '⚽'), game('bowling', '🎳'), game('slot', '🎰'),
];
