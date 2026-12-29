import { db } from 'sdk';
import { and, desc, eq, gte, inArray, lt } from 'sdk/db';
import { messages, nameHistory } from '../../schema.js';
import { now } from './time.js';

export const DELETABLE = 48 * 3600; // Telegram refuses to delete older messages

export const rememberMessage = (chat, messageId, mine, sentAt = now()) =>
  db.insert(messages).values({ key: `${chat.id}/${messageId}`, chatId: chat.id, messageId, mine, sentAt })
    .onConflictDoNothing({ target: messages.key }).run();

export const forgetMessages = (chat, ids) =>
  db.delete(messages).where(inArray(messages.key, ids.map((id) => `${chat.id}/${id}`))).run();

/** Newest first: message IDs from `from` on, below `before`, optionally only the owner's. */
export async function recentMessages(chat, { from = 0, before, mine, limit }) {
  const conditions = [eq(messages.chatId, chat.id), gte(messages.messageId, from), lt(messages.messageId, before)];
  if (mine !== undefined) conditions.push(eq(messages.mine, mine));
  const rows = await db.select().from(messages).where(and(...conditions)).orderBy(desc(messages.messageId)).limit(limit).all();
  return rows.filter((row) => now() - row.sentAt < DELETABLE).map((row) => row.messageId);
}

export const rememberName = (chat, before) =>
  db.insert(nameHistory).values({ chatId: chat.id, ...before, replacedAt: now() }).run();
export const findNames = (chat) =>
  db.select().from(nameHistory).where(eq(nameHistory.chatId, chat.id)).orderBy(desc(nameHistory.id)).limit(30).all();
export const forgetNames = (chat) => db.delete(nameHistory).where(eq(nameHistory.chatId, chat.id)).run();
