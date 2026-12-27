import { boolean, index, integer, json, table, text } from 'sdk/db';

// One row per business connection made by an owner. Times are unix seconds.
export const connections = table('connections', {
  id: text('id').primaryKey(),
  ownerId: integer('owner_id').notNull(),
  ownerName: text('owner_name').notNull(),
  userChatId: integer('user_chat_id').notNull(),
  rights: json('rights').notNull(),
  enabled: boolean('enabled').notNull(),
}, (t) => ({
  owner: index('idx_connections_owner').on(t.ownerId),
}));

// One row per person the owner chats with, per connection.
export const chats = table('chats', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(), // "<connection id>/<chat id>"
  connectionId: text('connection_id').notNull(),
  chatId: integer('chat_id').notNull(),
  name: text('name').notNull(),
  username: text('username'),
  known: boolean('known').notNull().default(false),
  firstSeenAt: integer('first_seen_at').notNull(),
  lastInAt: integer('last_in_at'), // decides the 24-hour reply window
  pausedUntil: integer('paused_until').notNull().default(0),
}, (t) => ({
  connection: index('idx_chats_connection').on(t.connectionId, t.chatId),
}));

// Settings changed from Telegram. Values from config.js are not copied here.
export const settings = table('settings', {
  key: text('key').primaryKey(), // "<scope>/<name>"
  scope: text('scope').notNull(), // "owner:<id>" or "chat:<chats.id>"
  name: text('name').notNull(),
  value: json('value').notNull(),
}, (t) => ({
  scope: index('idx_settings_scope').on(t.scope),
}));
