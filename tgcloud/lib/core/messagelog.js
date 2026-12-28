import { api, BotApiError, db, kv, tasks } from 'sdk';
import { inArray } from 'sdk/db';
import { logEntries } from '../../schema.js';
import { t } from '../locales/index.js';
import { loadSettings, setSetting } from '../settings/index.js';
import { findChat, getChat, updateChat } from './chats.js';
import { classify } from './classify.js';
import { getConnection } from './connections.js';
import { logError } from './log.js';
import { notifyOwner } from './notify.js';
import { isOwner } from './owner.js';
import { changeText, forgetTexts } from './texts.js';
import { formatMoment, now } from './time.js';

// Telegram lets people send photos, videos and voice or video messages that disappear, and the
// Bot API does not say which ones do. So these are only described, unless TeleMate sent them.
// shortcut: ordinary photos are not copied either, until Telegram marks the disappearing ones.
const MAY_DISAPPEAR = ['photo', 'video', 'video_note', 'voice'];
const KEEPABLE = ['animation', 'audio', 'document', 'sticker'];
// In this order: an animation also has `document`, and a venue also has `location`.
const KINDS = [...KEEPABLE, ...MAY_DISAPPEAR, 'contact', 'venue', 'location', 'poll', 'dice', 'story', 'paid_media', 'checklist'];
const TEXT = 4096;
const CAPTION = 1024;
const MAX_ATTEMPTS = 5;
const FILES_PER_DELETION = 10;

// --- what a message contains ------------------------------------------------
const details = {
  contact: ({ contact }) => `${contact.first_name} ${contact.phone_number}`,
  venue: ({ venue }) => venue.title,
  location: ({ location }) => `${location.latitude}, ${location.longitude}`,
  poll: ({ poll }) => poll.question,
  dice: ({ dice }) => `${dice.emoji} ${dice.value}`,
};

/** `label` stands in for what is not text: "[photo]". `media` is only set when it may be kept. */
function contentOf(message, { withMedia, ours }) {
  const kind = KINDS.find((name) => message[name]);
  const text = message.text ?? message.caption ?? details[kind]?.(message) ?? '';
  const entities = message.entities ?? message.caption_entities;
  if (message.text) return { label: null, text, entities, media: null };
  const keep = withMedia && !message.has_protected_content && (KEEPABLE.includes(kind) || (ours && MAY_DISAPPEAR.includes(kind)));
  const file = keep && (kind === 'photo' ? message.photo.at(-1) : message[kind]).file_id;
  return { label: `[${t(kind ? `kind.${kind}` : 'kind.other')}]`, text, entities, media: keep ? { type: kind, file } : null };
}
const plain = ({ label, text }) => [label, text].filter(Boolean).join('\n');

// --- what is sent to the log ------------------------------------------------
function textRequests(text, entities) {
  if (text.length <= TEXT) return [{ method: 'sendMessage', params: { text, entities, link_preview_options: { is_disabled: true } } }];
  return [...textRequests(text.slice(0, TEXT)), ...textRequests(text.slice(TEXT))];
}

function requestsFor(header, { label, text, entities, media }) {
  const top = media && media.type !== 'sticker' ? header : [header, label].filter(Boolean).join('\n');
  const full = text ? `${top}\n${text}` : top;
  const shifted = entities?.map((entity) => ({ ...entity, offset: entity.offset + top.length + 1 }));
  if (!media) return textRequests(full, shifted);
  const method = `send${media.type.split('_').map((part) => part[0].toUpperCase() + part.slice(1)).join('')}`;
  // Stickers and round videos have no caption.
  if (['sticker', 'video_note'].includes(media.type) || full.length > CAPTION) {
    return [...textRequests(full, shifted), { method, params: { [media.type]: media.file } }];
  }
  return [{ method, params: { [media.type]: media.file, caption: full, caption_entities: shifted } }];
}

const describe = (chat) => `${chat.name} (${chat.username ? `@${chat.username}, ` : ''}${chat.chatId})`;
const headerOf = (chat, settings, mine, date) =>
  t(mine ? 'log_out' : 'log_in', { who: describe(chat), time: formatMoment(date, settings.get('timezone')) });

const enqueue = (connection, chat, requests) =>
  tasks.enqueue('sendLog', { ownerId: connection.ownerId, chatRowId: chat.id, requests });

// --- events -----------------------------------------------------------------
const isLogged = (chat, settings, mine) => settings.get('log.enabled') && settings.get('log.chat') !== null
  && !chat.ignored && !(mine && settings.get('log.direction') === 'incoming');
const keyOf = (chat, messageId) => `${chat.id}/${messageId}`;

async function store(chat, messageId, values) {
  const row = { key: keyOf(chat, messageId), chatId: chat.id, ...values };
  await db.insert(logEntries).values(row).onConflictDoUpdate({ target: logEntries.key, set: values }).run();
}

/** Queues a copy of a message for the log. Never throws: replies must not depend on the log. */
export async function logMessage(connection, chat, message, { mine, ours = false, settings }) {
  try {
    settings ??= await loadSettings(connection.ownerId, chat);
    if (!isLogged(chat, settings, mine)) return;
    const content = contentOf(message, { withMedia: settings.get('log.media') && !chat.autoDelete, ours });
    if ((settings.get('log.edits') || settings.get('log.deletions')) && !chat.autoDelete) {
      await store(chat, message.message_id, { mine, text: plain(content), media: content.media, sentAt: message.date });
    }
    await enqueue(connection, chat, requestsFor(headerOf(chat, settings, mine, message.date), content));
  } catch (error) {
    logError('message log', error);
  }
}

export async function onBusinessEdit(message) {
  const connection = await getConnection(message.business_connection_id);
  const kind = connection ? classify(message, connection.ownerId) : 'ignore';
  const chat = kind !== 'ignore' && (await findChat(connection.id, message.chat.id));
  if (!chat) return;
  await changeText(chat, message);
  const settings = await loadSettings(connection.ownerId, chat);
  const mine = kind === 'owner' || kind === 'automatic';
  if (!isLogged(chat, settings, mine) || !settings.get('log.edits')) return;

  const [entry] = await db.select().from(logEntries).where(inArray(logEntries.key, [keyOf(chat, message.message_id)])).all();
  if (!entry && mine) return; // a command that became its result, or older than the log
  const content = contentOf(message, { withMedia: settings.get('log.media') && !chat.autoDelete, ours: false });
  const after = plain(content);
  if (entry?.text === after) return; // Telegram also reports changes that nobody sees
  if (!chat.autoDelete) await store(chat, message.message_id, { mine, text: after, media: content.media, sentAt: entry?.sentAt ?? now() });
  const header = headerOf(chat, settings, mine, now());
  await enqueue(connection, chat, textRequests(`${header}\n${t(entry ? 'log_edited' : 'log_edited_unknown', { before: entry?.text, after })}`));
}

export async function onBusinessDeleted({ business_connection_id: connectionId, chat: { id: chatId }, message_ids: ids }) {
  const connection = await getConnection(connectionId);
  const chat = connection && (await findChat(connection.id, chatId));
  if (!chat) return;
  await forgetTexts(chat, ids);
  const entries = await db.delete(logEntries).where(inArray(logEntries.key, ids.map((id) => keyOf(chat, id)))).returning();
  const settings = await loadSettings(connection.ownerId, chat);
  const shown = entries.filter((entry) => isLogged(chat, settings, entry.mine)).sort((a, b) => a.sentAt - b.sentAt);
  if (!shown.length || !settings.get('log.deletions')) return;

  // Clearing a chat must not flood the log, so many texts are shortened. The log has them in full.
  const room = Math.max(100, Math.floor(12000 / shown.length));
  const lines = shown.map(({ mine, sentAt, text }) =>
    `${headerOf(chat, settings, mine, sentAt)}\n${text.length > room ? `${text.slice(0, room)}…` : text}`);
  const files = shown.filter((entry) => entry.media).slice(0, FILES_PER_DELETION)
    .flatMap(({ media }) => requestsFor(t('log_deleted_file'), { media }));
  await enqueue(connection, chat, [...textRequests(`${t('log_deleted', { count: shown.length })}\n\n${lines.join('\n\n')}`), ...files]);
}

// --- the task ---------------------------------------------------------------
const again = (input, delay = 1) => tasks.enqueue('sendLog', { ...input, attempt: (input.attempt ?? 0) + 1 }, { delay });

const warningKey = (ownerId) => `logwarned:${ownerId}`;
async function warnOnce(ownerId, key) {
  if (!(await kv.add(warningKey(ownerId), 1, { ttl: 86400 }))) return;
  if (!(await notifyOwner({ userChatId: ownerId }, t(key)))) await kv.delete(warningKey(ownerId));
}

/** The person's topic. null: use the shared feed, undefined: another task is creating it. */
async function topicOf(ownerId, chatRow, logChat) {
  const known = (chat) => (chat.topicChat === logChat ? chat.topicId : null);
  if (known(chatRow)) return known(chatRow);
  const lock = `topic:${chatRow.id}:${logChat}`;
  if (!(await kv.add(lock, 1, { ttl: 30 }))) return undefined;
  try {
    const chat = await getChat(chatRow.id); // it may have been created just before the lock
    if (known(chat)) return known(chat);
    const { message_thread_id: topicId } = await api.createForumTopic({ chat_id: logChat, name: chat.name.slice(0, 128) });
    await updateChat(chat, { topicId, topicChat: logChat });
    return topicId;
  } catch (error) {
    const { retry_after: wait, migrate_to_chat_id: moved } = error.parameters ?? {};
    if (!(error instanceof BotApiError) || error.code !== 400 || wait || moved) throw error;
    logError('createForumTopic', error);
    await setSetting({ ownerId }, 'log.topics', false);
    await warnOnce(ownerId, 'log_no_topics');
    return null;
  } finally {
    await kv.delete(lock);
  }
}

/** Sends queued requests to the log chat. What is left is queued again when Telegram says to wait. */
export async function sendLog(input) {
  const { ownerId, chatRowId, attempt = 0 } = input;
  const chat = await getChat(chatRowId);
  if (!chat || !isOwner(ownerId)) return;
  const settings = await loadSettings(ownerId, chat);
  const logChat = settings.get('log.chat');
  if (!settings.get('log.enabled') || logChat === null) return;

  const requests = [...input.requests];
  try {
    const topic = settings.get('log.topics') ? await topicOf(ownerId, chat, logChat) : null;
    if (topic === undefined) return void (await again(input, 3));
    const target = { chat_id: logChat, disable_notification: settings.get('log.silent'), ...(topic && { message_thread_id: topic }) };
    while (requests.length) {
      await api[requests[0].method]({ ...target, ...requests[0].params });
      requests.shift();
    }
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    const { retry_after: wait, migrate_to_chat_id: moved } = error.parameters ?? {};
    const topicGone = chat.topicId && /thread|topic/i.test(error.description);
    if (moved) await setSetting({ ownerId }, 'log.chat', moved);
    if (topicGone) await updateChat(chat, { topicId: null });
    if ((wait || moved || topicGone) && attempt < MAX_ATTEMPTS) return void (await again({ ...input, requests }, wait));
    logError('message log', error);
    await warnOnce(ownerId, 'log_failed');
  }
}

// --- choosing the chat --------------------------------------------------------
/** Tries the chat with a test message and returns what to tell the owner. */
export async function setLogChat(ownerId, chatId) {
  let info;
  try {
    info = await api.getChat({ chat_id: chatId });
    await api.sendMessage({ chat_id: chatId, text: t('log_test') });
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    logError('log chat', error);
    return t('log_refused');
  }
  const isPublic = info.type !== 'private' && Boolean(info.username || info.active_usernames?.length);
  const scope = { ownerId };
  await setSetting(scope, 'log.enabled', !isPublic); // first, so nothing reaches a public chat meanwhile
  await setSetting(scope, 'log.topics', info.is_forum === true);
  await setSetting(scope, 'log.chat', chatId);
  await kv.delete(warningKey(ownerId));
  return t(isPublic ? 'log_public' : 'log_ready');
}
