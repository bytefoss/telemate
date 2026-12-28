import { db } from 'sdk';
import { and, eq, isNotNull, lte, sql } from 'sdk/db';
import { chats } from '../../schema.js';
import { FOREVER } from './time.js';

const keyOf = (connectionId, chatId) => `${connectionId}/${chatId}`;

export const findChat = (connectionId, chatId) =>
  db.select().from(chats).where(eq(chats.key, keyOf(connectionId, chatId))).get();

/** Finds a person by username or Telegram ID, as typed by the owner. */
export const findPerson = (connectionId, { username, chatId }) =>
  (chatId ? findChat(connectionId, chatId) : db.select().from(chats)
    .where(and(eq(chats.connectionId, connectionId), sql`lower(${chats.username}) = ${username.toLowerCase()}`)).get());

export const getChat = (id) => db.select().from(chats).where(eq(chats.id, id)).get();

/** People whose message the owner has not answered since `before`, longest first. */
export const waitingChats = (connection, before, limit = 100) => db.select().from(chats).where(and(
  eq(chats.connectionId, connection.id), isNotNull(chats.waitingSince), lte(chats.waitingSince, before), eq(chats.ignored, false),
)).orderBy(chats.waitingSince).limit(limit).all();

export async function updateChat(chat, values) {
  await db.update(chats).set(values).where(eq(chats.id, chat.id)).run();
  return { ...chat, ...values };
}

/** The owner answered by hand: nobody waits, and whoever they talk to is no stranger. */
export const markAnswered = (chat) => updateChat(chat, {
  waitingSince: null, reminded: false, filter: null, flow: null, approvedUntil: chat.approvedUntil ?? FOREVER,
});

/**
 * Records a message. `isNew` is true for exactly one caller, even when messages arrive together.
 * `before` is the name and username until now, when they changed.
 */
export async function touchChat(connection, message, { incoming, waiting }) {
  const { id: chatId, first_name = '', last_name = '', username = null } = message.chat;
  const profile = { name: `${first_name} ${last_name}`.trim() || String(chatId), username };
  if (incoming) profile.languageCode = message.from.language_code ?? null;
  const [created] = await db.insert(chats).values({
    key: keyOf(connection.id, chatId), connectionId: connection.id, chatId, ...profile,
    firstSeenAt: message.date, lastInAt: incoming ? message.date : null, waitingSince: waiting ? message.date : null,
  }).onConflictDoNothing({ target: chats.key }).returning();
  if (created) return { chat: created, isNew: true };

  const chat = await findChat(connection.id, chatId);
  const lastInAt = incoming ? Math.max(chat.lastInAt ?? 0, message.date) : chat.lastInAt;
  const waitingSince = chat.waitingSince ?? (waiting ? message.date : null);
  const changed = chat.name !== profile.name || chat.username !== username;
  return {
    chat: await updateChat(chat, { ...profile, lastInAt, waitingSince }), isNew: false,
    before: changed ? { name: chat.name, username: chat.username } : null,
  };
}
