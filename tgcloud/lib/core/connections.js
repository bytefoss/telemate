import { api, db } from 'sdk';
import { and, eq, ne, sql } from 'sdk/db';
import { connections } from '../../schema.js';
import { isOwner } from './owner.js';
import { forgetWarnings } from './rights.js';

const find = (id) => db.select().from(connections).where(eq(connections.id, id)).get();

/** Stores a BusinessConnection of an owner. Returns null for anyone else. */
export async function saveConnection(update) {
  if (!isOwner(update.user.id)) return null;
  const before = await find(update.id);
  const connection = {
    id: update.id,
    ownerId: update.user.id,
    ownerName: update.user.first_name,
    userChatId: update.user_chat_id,
    rights: update.rights ?? {},
    enabled: update.is_enabled,
  };
  const { id: _id, ...values } = connection;
  await db.insert(connections).values(connection)
    .onConflictDoUpdate({ target: connections.id, set: values }).run();
  await forgetWarnings(connection);
  if (connection.enabled) await takeOver(connection);
  return { connection, isNew: connection.enabled && !before?.enabled };
}

// Whether a reconnected account keeps its connection ID is undocumented. If it changes,
// the people move to the new one. A chat already present there stays as it is.
async function takeOver({ id, ownerId }) {
  await db.run(sql`UPDATE OR IGNORE chats SET connection_id = ${id}, key = ${id} || '/' || chat_id
    WHERE connection_id IN (SELECT id FROM connections WHERE owner_id = ${ownerId} AND id <> ${id})`);
  await db.update(connections).set({ enabled: false })
    .where(and(eq(connections.ownerId, ownerId), ne(connections.id, id))).run();
}

/** The connection a business message belongs to, or null when it is not an owner's active one. */
export async function getConnection(id) {
  const connection = (await find(id))
    ?? (await saveConnection(await api.getBusinessConnection({ business_connection_id: id })))?.connection;
  return connection?.enabled && isOwner(connection.ownerId) ? connection : null;
}

export const activeConnection = (ownerId) =>
  db.select().from(connections).where(and(eq(connections.ownerId, ownerId), eq(connections.enabled, true))).get();
