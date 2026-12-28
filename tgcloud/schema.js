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
  languageCode: text('language_code'), // as reported by Telegram
  filter: text('filter'), // stranger filter: null, 'asked' or 'answered'
  approvedUntil: integer('approved_until'), // null: undecided, 0: refused
  ignored: boolean('ignored').notNull().default(false),
  waitingSince: integer('waiting_since'), // first message the owner has not answered
  reminded: boolean('reminded').notNull().default(false),
  alertedAt: integer('alerted_at'),
  tags: json('tags'), // lowercase words, or null
  memo: text('memo'), // the owner's note about this person
  stage: text('stage'),
  flow: json('flow'), // the form or order being filled in, see lib/core/flow.js
  autoDelete: boolean('auto_delete').notNull().default(false), // an auto-delete timer was set
  topicId: integer('topic_id'), // this person's topic in the log chat `topicChat`
  topicChat: integer('topic_chat'),
}, (t) => ({
  connection: index('idx_chats_connection').on(t.connectionId, t.chatId),
  waiting: index('idx_chats_waiting').on(t.connectionId, t.waitingSince),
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

// Saved answers. Those with `faq` are offered to people as buttons.
export const notes = table('notes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(), // "<owner id>/<name>"
  ownerId: integer('owner_id').notNull(),
  name: text('name').notNull(),
  reply: json('reply').notNull(),
  faq: boolean('faq').notNull().default(false),
}, (t) => ({
  owner: index('idx_notes_owner').on(t.ownerId),
}));

// Work for later: 'send' (payload: { text }) and 'delete' (payload: { messageId }).
export const jobs = table('jobs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ownerId: integer('owner_id').notNull(),
  chatId: integer('chat_id').notNull(), // chats.id
  kind: text('kind').notNull(),
  runAt: integer('run_at').notNull(),
  payload: json('payload').notNull(),
  daily: boolean('daily').notNull().default(false),
  status: text('status').notNull().default('pending'), // or 'running'
}, (t) => ({
  due: index('idx_jobs_due').on(t.status, t.runAt),
  owner: index('idx_jobs_owner').on(t.ownerId),
}));

// Message IDs for .del and .purge. Telegram allows deletion for 48 hours, so rows live that long.
export const messages = table('messages', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(), // "<chats.id>/<message id>"
  chatId: integer('chat_id').notNull(), // chats.id
  messageId: integer('message_id').notNull(),
  mine: boolean('mine').notNull(), // from the owner's side, including the bot
  sentAt: integer('sent_at').notNull(),
}, (t) => ({
  chat: index('idx_messages_chat').on(t.chatId, t.messageId),
  sent: index('idx_messages_sent').on(t.sentAt),
}));

// Earlier names of people. Filled only while the history feature is on.
export const nameHistory = table('name_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  chatId: integer('chat_id').notNull(), // chats.id
  name: text('name').notNull(),
  username: text('username'),
  replacedAt: integer('replaced_at').notNull(),
}, (t) => ({
  chat: index('idx_name_history_chat').on(t.chatId),
  replaced: index('idx_name_history_replaced').on(t.replacedAt),
}));

// Forms and orders people sent.
export const requests = table('requests', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ownerId: integer('owner_id').notNull(),
  chatId: integer('chat_id').notNull(), // chats.id
  kind: text('kind').notNull(), // 'form' or 'order'
  title: text('title').notNull(),
  answers: json('answers').notNull(), // [[question, answer], …]
  status: text('status').notNull().default('new'),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  owner: index('idx_requests_owner').on(t.ownerId, t.kind),
  chat: index('idx_requests_chat').on(t.chatId),
}));

export const bookings = table('bookings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(), // "<chats.id>/<start>/<service>", longer once cancelled
  ownerId: integer('owner_id').notNull(),
  chatId: integer('chat_id').notNull(), // chats.id
  service: text('service').notNull(),
  startsAt: integer('starts_at').notNull(),
  endsAt: integer('ends_at').notNull(),
  status: text('status').notNull(), // 'booked' or 'cancelled'
}, (t) => ({
  owner: index('idx_bookings_owner').on(t.ownerId, t.status, t.startsAt),
  chat: index('idx_bookings_chat').on(t.chatId),
}));

// Copies of messages, to show what was edited or deleted. Filled only while the log is on.
export const logEntries = table('log_entries', {
  key: text('key').primaryKey(), // "<chats.id>/<message id>"
  chatId: integer('chat_id').notNull(), // chats.id
  mine: boolean('mine').notNull(),
  text: text('text').notNull(),
  media: json('media'), // { type, file }, never for media that may disappear
  sentAt: integer('sent_at').notNull(),
}, (t) => ({
  chat: index('idx_log_entries_chat').on(t.chatId),
  sent: index('idx_log_entries_sent').on(t.sentAt),
}));

// Recent texts for the AI. Filled only while the AI is on, and kept for three days.
export const texts = table('texts', {
  key: text('key').primaryKey(), // "<chats.id>/<message id>"
  chatId: integer('chat_id').notNull(), // chats.id
  messageId: integer('message_id').notNull(),
  mine: boolean('mine').notNull(),
  text: text('text').notNull(),
  sentAt: integer('sent_at').notNull(),
}, (t) => ({
  chat: index('idx_texts_chat').on(t.chatId, t.messageId),
  sent: index('idx_texts_sent').on(t.sentAt),
}));

// Numbers per day, without any message text.
export const stats = table('stats', {
  key: text('key').primaryKey(), // "<owner id>/<day>/<name>"
  ownerId: integer('owner_id').notNull(),
  day: integer('day').notNull(), // 20270104, in the owner's timezone
  name: text('name').notNull(), // 'messages', 'people', 'replies', 'rule:<word>', …
  amount: integer('amount').notNull(),
}, (t) => ({
  owner: index('idx_stats_owner').on(t.ownerId, t.day),
}));

// Questions the AI had no answer to, kept for 30 days.
export const questions = table('questions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  ownerId: integer('owner_id').notNull(),
  chatId: integer('chat_id').notNull(), // chats.id
  text: text('text').notNull(),
  askedAt: integer('asked_at').notNull(),
}, (t) => ({
  owner: index('idx_questions_owner').on(t.ownerId),
  chat: index('idx_questions_chat').on(t.chatId),
}));

// Keys of external services. Never log, export or show `value`.
export const secrets = table('secrets', {
  key: text('key').primaryKey(), // "<owner id>/<service>"
  ownerId: integer('owner_id').notNull(),
  service: text('service').notNull(),
  value: text('value').notNull(),
}, (t) => ({
  owner: index('idx_secrets_owner').on(t.ownerId),
}));
