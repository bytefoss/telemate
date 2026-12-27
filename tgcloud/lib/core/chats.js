import { db } from 'sdk';
import { eq } from 'sdk/db';
import { chats } from '../../schema.js';

const keyOf = (connectionId, chatId) => `${connectionId}/${chatId}`;

export const findChat = (connectionId, chatId) =>
  db.select().from(chats).where(eq(chats.key, keyOf(connectionId, chatId))).get();

export const getChat = (id) => db.select().from(chats).where(eq(chats.id, id)).get();

export async function updateChat(chat, values) {
  await db.update(chats).set(values).where(eq(chats.id, chat.id)).run();
  return { ...chat, ...values };
}

/** Records a message. `isNew` is true for exactly one caller, even when messages arrive together. */
export async function touchChat(connection, message, { incoming }) {
  const { id: chatId, first_name = '', last_name = '', username = null } = message.chat;
  const profile = { name: `${first_name} ${last_name}`.trim() || String(chatId), username };
  const [created] = await db.insert(chats).values({
    key: keyOf(connection.id, chatId), connectionId: connection.id, chatId, ...profile,
    firstSeenAt: message.date, lastInAt: incoming ? message.date : null,
  }).onConflictDoNothing({ target: chats.key }).returning();
  if (created) return { chat: created, isNew: true };

  const chat = await findChat(connection.id, chatId);
  const lastInAt = incoming ? Math.max(chat.lastInAt ?? 0, message.date) : chat.lastInAt;
  return { chat: await updateChat(chat, { ...profile, lastInAt }), isNew: false };
}
