import { db } from 'sdk';
import { and, desc, eq, gte, inArray } from 'sdk/db';
import { texts } from '../../schema.js';
import { loadSettings } from '../settings/index.js';
import { logError } from './log.js';

export const TEXT_DAYS = 3;
const keyOf = (chat, messageId) => `${chat.id}/${messageId}`;

/** Keeps a text for the AI, only while the owner uses it in this chat. Never throws. */
export async function rememberText(connection, chat, { message_id: messageId, text, caption, date }, { mine, settings }) {
  const content = text ?? caption;
  if (!content || chat.autoDelete || chat.ignored) return;
  try {
    settings ??= await loadSettings(connection.ownerId, chat);
    if (!settings.get('ai.enabled') && !settings.get('ai_tools.enabled')) return;
    await db.insert(texts).values({ key: keyOf(chat, messageId), chatId: chat.id, messageId, mine, text: content, sentAt: date })
      .onConflictDoUpdate({ target: texts.key, set: { text: content } }).run();
  } catch (error) {
    logError('texts', error);
  }
}

export const changeText = (chat, { message_id: messageId, text, caption }) =>
  db.update(texts).set({ text: text ?? caption ?? '' }).where(eq(texts.key, keyOf(chat, messageId))).run();
export const forgetTexts = (chat, ids) =>
  db.delete(texts).where(ids ? inArray(texts.key, ids.map((id) => keyOf(chat, id))) : eq(texts.chatId, chat.id)).run();

/** The last texts of one chat, oldest first. */
export async function recentTexts(chat, { limit, since = 0 }) {
  const rows = await db.select().from(texts).where(and(eq(texts.chatId, chat.id), gte(texts.sentAt, since)))
    .orderBy(desc(texts.messageId)).limit(limit).all();
  return rows.reverse();
}
