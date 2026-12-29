import { db, kv } from 'sdk';
import { eq, sql } from 'sdk/db';
import {
  bookings, chats, connections, jobs, logEntries, messages, nameHistory, notes, questions, requests, secrets, settings, stats, texts,
} from '../../schema.js';
import { t } from '../locales/index.js';
import { getChat } from './chats.js';
import { UserError } from './errors.js';
import { profileKey, revertProfile } from './profile.js';

const BY_CHAT = [bookings, jobs, logEntries, messages, nameHistory, questions, requests, texts];
const BY_OWNER = [bookings, jobs, notes, questions, requests, secrets, stats];
const suggestion = (chatRowId) => `suggestion:${chatRowId}`;

const ofOwner = (ownerId) => sql`${chats.connectionId} IN (SELECT id FROM connections WHERE owner_id = ${ownerId})`;
export const countPeople = (ownerId) => db.$count(chats, ofOwner(ownerId));

/** Deletes everything stored about one person. The chat in Telegram is not touched. */
export async function forgetPerson(chat) {
  for (const table of BY_CHAT) await db.delete(table).where(eq(table.chatId, chat.id)).run();
  await db.delete(settings).where(eq(settings.scope, `chat:${chat.id}`)).run();
  await kv.delete(suggestion(chat.id));
  await db.delete(chats).where(eq(chats.id, chat.id)).run(); // last, so an interrupted run can be repeated
}

/** Deletes everything about the owner except the connection itself, which TeleMate needs to work. */
export async function forgetEverything(ownerId) {
  try {
    await revertProfile(ownerId); // the original name and bio are deleted below
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
  }
  const ids = new Set((await db.select({ id: chats.id }).from(chats).where(ofOwner(ownerId)).all()).map((row) => row.id));
  const theirs = sql`SELECT id FROM chats WHERE connection_id IN (SELECT id FROM connections WHERE owner_id = ${ownerId})`;
  for (const table of BY_CHAT) await db.delete(table).where(sql`${table.chatId} IN (${theirs})`).run();
  for (const table of BY_OWNER) await db.delete(table).where(eq(table.ownerId, ownerId)).run();
  await db.delete(settings).where(sql`${settings.scope} = ${`owner:${ownerId}`} OR ${settings.scope} IN (SELECT 'chat:' || id FROM (${theirs}))`).run();
  await db.delete(chats).where(ofOwner(ownerId)).run();

  let cursor;
  do {
    const page = await kv.list({ prefix: 'suggestion:', limit: 1000, ...(cursor && { cursor }) });
    for (const key of page.keys) if (ids.has(Number(key.split(':')[1]))) await kv.delete(key);
    cursor = page.cursor;
  } while (cursor);
  for (const name of ['pause', 'away', 'prompt', 'import', 'gifts', 'giftset', 'stories']) await kv.delete(`${name}:${ownerId}`);
  await kv.delete(profileKey(ownerId));
}

export const privacyActions = {
  async forgetPerson(ownerId, { chatRowId }) {
    const chat = await getChat(chatRowId);
    const owned = chat && (await db.select().from(connections).where(eq(connections.id, chat.connectionId)).get())?.ownerId === ownerId;
    if (!owned) throw new UserError(t('no_entry'));
    await forgetPerson(chat);
    return t('person_forgotten', { name: chat.name });
  },
  async forgetEverything(ownerId) {
    await forgetEverything(ownerId);
    return t('all_forgotten');
  },
};
