import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { calls, db, failures, kv, queued, responses } from 'sdk';
import { chats, logEntries } from '../tgcloud/schema.js';
import { loadSettings } from '../tgcloud/lib/settings/index.js';
import { FRIEND, OWNER, botChat, connect, cron, deliver, notices, ownerSays, press, receive, reset, runTasks, sent, setConfig, tick } from './support/helpers.js';

const LOG = -100500;
const DAY = 86400;
const base = { welcome: { enabled: false }, information: { enabled: true } };
const setup = async (log = {}, more = {}) => {
  reset({ ...base, ...more, log: { enabled: true, chat: LOG, ...log } });
  await connect();
};
const logged = () => calls.filter((c) => c.params?.chat_id === LOG && c.method.startsWith('send'));
const texts = () => logged().map((c) => c.params.text ?? c.params.caption);
const drain = async () => { for (let i = 0; queued.length && i < 10; i++) await runTasks(); };
const edit = (message_id, text, extra) => deliver('edited_business_message', {
  message_id, date: 0, business_connection_id: 'conn-A', from: FRIEND, text, chat: { ...FRIEND, type: 'private' }, ...extra,
});
const remove = (...message_ids) => deliver('deleted_business_messages', {
  business_connection_id: 'conn-A', chat: { ...FRIEND, type: 'private' }, message_ids,
});
const share = (chat_id = LOG, from = OWNER) => deliver('message', {
  message_id: 1, date: 0, from, chat: { id: from.id, type: 'private' }, chat_shared: { request_id: 1, chat_id },
});
beforeEach(() => setup());

// --- what is logged -----------------------------------------------------------
test('is off unless switched on', async () => {
  reset(base);
  await connect();
  await receive('hi');
  assert.equal(queued.length, 0);
  assert.equal((await db.select().from(logEntries).all()).length, 0);
});

test('both directions are logged through a task, with who, ID and time, and without a business connection', async () => {
  await receive('hello', { chat: { ...FRIEND, type: 'private' } });
  assert.equal(logged().length, 0, 'only queued so far');
  await ownerSays('hi Finn', { chat: { ...FRIEND, type: 'private' } });
  await drain();
  assert.match(texts()[0], /^Finn \(@finn, 50\) → you, .*12:00\nhello$/);
  assert.match(texts()[1], /^You → Finn \(@finn, 50\), .*12:00\nhi Finn$/);
  assert.ok(logged().every((c) => !('business_connection_id' in c.params) && c.params.disable_notification === true));
});

test('incoming only leaves out what the owner writes', async () => {
  await setup({ direction: 'incoming', silent: false });
  await receive('hello');
  await ownerSays('hi');
  await drain();
  assert.equal(logged().length, 1);
  assert.equal(logged()[0].params.disable_notification, false);
});

test('commands are not logged, automatic replies and results are', async () => {
  await setup({}, { keywords: { rules: [{ match: 'exact', words: ['price'], reply: { text: 'Ten' } }] } });
  await receive('price');
  await ownerSays('.calc 2+3', { message_id: 700 });
  await drain();
  const all = texts().join('\n');
  assert.match(all, /You → Finn.*\nTen/);
  assert.match(all, /= ?5|5/);
  assert.ok(!all.includes('.calc'));
});

test('automatic away messages of Telegram itself are logged but answer nothing', async () => {
  await receive('hello');
  await ownerSays('I am away', { is_from_offline: true });
  await drain();
  assert.match(texts().at(-1), /I am away/);
});

test('links keep their target behind the header', async () => {
  await receive('see here', { entities: [{ type: 'text_link', offset: 4, length: 4, url: 'https://example.com' }] });
  await drain();
  const { text, entities: [link] } = logged()[0].params;
  assert.equal(text.slice(link.offset, link.offset + link.length), 'here');
});

test('a very long message arrives whole', async () => {
  await receive('x'.repeat(4096));
  await drain();
  assert.ok(texts().every((text) => text.length <= 4096));
  assert.equal(texts().join('').match(/x/g).length, 4096);
});

test('ignored people and people left out in their panel are not logged', async () => {
  await receive('one');
  await press('chat:1:f.log');
  await press('chat:1:f.log');
  queued.length = 0;
  await receive('two');
  assert.equal(queued.length, 0);
  await setup();
  await receive('one');
  await press('chat:1:ignore');
  queued.length = 0;
  await receive('two');
  assert.equal(queued.length, 0);
});

// --- media ----------------------------------------------------------------------
test('files and stickers are sent again by file ID', async () => {
  await receive(undefined, { document: { file_id: 'doc' }, caption: 'the bill' });
  await receive(undefined, { sticker: { file_id: 'st' } });
  await receive(undefined, { animation: { file_id: 'gif' }, document: { file_id: 'gif' } });
  await drain();
  assert.deepEqual(logged().map((c) => c.method), ['sendDocument', 'sendMessage', 'sendSticker', 'sendAnimation']);
  assert.equal(logged()[0].params.document, 'doc');
  assert.match(logged()[0].params.caption, /Finn[\s\S]*the bill$/);
});

test('media that can be sent to disappear is described, never sent again or stored', async () => {
  const file = { file_id: 'SECRET' };
  await receive(undefined, { photo: [file], caption: 'look' });
  await receive(undefined, { video: file });
  await receive(undefined, { voice: file });
  await receive(undefined, { video_note: file });
  await ownerSays(undefined, { photo: [file] });
  await receive(undefined, { live_photo: file, photo: [file] });
  await receive(undefined, { document: file, has_protected_content: true });
  await receive('see', { reply_to_message: { message_id: 1, photo: [file] } });
  const stored = JSON.stringify([queued, await db.select().from(logEntries).all()]);
  assert.ok(!stored.includes('SECRET'));
  await drain();
  assert.ok(!JSON.stringify(calls).includes('SECRET'));
  assert.match(texts()[0], /\[photo\]\nlook/);
});

test('in a chat with an auto-delete timer no media is kept and nothing stored', async () => {
  await receive(undefined, { message_auto_delete_timer_changed: { message_auto_delete_time: 60 } });
  await receive(undefined, { document: { file_id: 'SECRET' } });
  await receive('gone soon');
  assert.ok(!JSON.stringify(queued).includes('SECRET'));
  assert.equal((await db.select().from(logEntries).all()).length, 0);
  await receive(undefined, { message_auto_delete_timer_changed: { message_auto_delete_time: 0 } });
  await receive(undefined, { document: { file_id: 'doc' } });
  await drain();
  assert.equal(logged().at(-1).params.document, 'doc');
});

test('text only describes every file', async () => {
  await setup({ media: false });
  await receive(undefined, { document: { file_id: 'doc' }, caption: 'bill' });
  await drain();
  assert.match(texts()[0], /\[file\]\nbill/);
});

test('other types get a short description', async () => {
  await receive(undefined, { contact: { first_name: 'Ann', phone_number: '+123' } });
  await receive(undefined, { venue: { title: 'Cafe', location: {} }, location: { latitude: 1, longitude: 2 } });
  await receive(undefined, { location: { latitude: 1.5, longitude: 2 } });
  await receive(undefined, { poll: { question: 'Lunch?' } });
  await receive(undefined, { something_new: {} });
  await drain();
  const bodies = texts().map((text) => text.split('\n').slice(1).join('\n'));
  assert.deepEqual(bodies, ['[contact]\nAnn +123', '[place]\nCafe', '[location]\n1.5, 2', '[poll]\nLunch?', '[another type of message]']);
});

// --- edits and deletions --------------------------------------------------------
test('edits show before and after, once', async () => {
  await receive('at 5', { message_id: 800 });
  await edit(800, 'at 6');
  await edit(800, 'at 6');
  await drain();
  assert.equal(logged().length, 2);
  assert.match(texts()[1], /edited[\s\S]*at 5[\s\S]*at 6/i);
  await edit(800, 'at 7');
  await drain();
  assert.match(texts()[2], /at 6[\s\S]*at 7/);
});

test('turning a command into its result is not an edit', async () => {
  await ownerSays('.calc 2+3', { message_id: 801 });
  await drain();
  const count = logged().length;
  await edit(801, '2+3 = 5', { from: OWNER });
  await edit(802, 'unknown', { from: OWNER });
  await drain();
  assert.equal(logged().length, count);
});

test('deleted messages are shown again, files included, and then forgotten', async () => {
  await receive('secret plan', { message_id: 810 });
  await receive(undefined, { message_id: 811, document: { file_id: 'doc' } });
  await drain();
  calls.length = 0;
  await remove(810, 811, 999);
  await drain();
  assert.match(texts()[0], /deleted[\s\S]*secret plan[\s\S]*\[file\]/i);
  assert.equal(logged()[1].params.document, 'doc');
  assert.equal((await db.select().from(logEntries).all()).length, 0);
  calls.length = 0;
  await remove(999);
  await drain();
  assert.equal(calls.length, 0);
});

test('many deleted messages stay a handful of log messages', async () => {
  const ids = Array.from({ length: 60 }, (_, i) => 1000 + i);
  for (const message_id of ids) await receive('y'.repeat(2000), { message_id, ...(message_id < 1020 && { text: undefined, document: { file_id: 'd' } }) });
  queued.length = 0;
  await remove(...ids);
  await drain();
  assert.ok(logged().length <= 15, String(logged().length));
});

test('edits and deletions can be switched off, and then no text is stored', async () => {
  await setup({ edits: false, deletions: false });
  await receive('one', { message_id: 820 });
  assert.equal((await db.select().from(logEntries).all()).length, 0);
  queued.length = 0;
  await edit(820, 'two');
  await remove(820);
  assert.equal(queued.length, 0);
});

test('stored copies go after the retention time, also when the connection ended', async () => {
  await setup({ retention_days: 2 });
  await receive('old');
  tick(DAY);
  await cron();
  assert.equal((await db.select().from(logEntries).all()).length, 1);
  await connect({ enabled: false });
  tick(DAY + 60);
  await cron();
  assert.equal((await db.select().from(logEntries).all()).length, 0);
});

// --- topics ---------------------------------------------------------------------
test('a forum gets one topic per person, created once', async () => {
  await setup({ topics: true });
  responses.createForumTopic = { message_thread_id: 77 };
  await receive('one');
  await receive('two');
  await drain();
  assert.equal(calls.filter((c) => c.method === 'createForumTopic').length, 1);
  assert.deepEqual(logged().map((c) => c.params.message_thread_id), [77, 77]);
});

test('two log tasks at once do not create two topics', async () => {
  await setup({ topics: true });
  responses.createForumTopic = { message_thread_id: 77 };
  await receive('one');
  await receive('two');
  const { default: sendLog } = await import('../tgcloud/tasks/sendLog.js');
  await Promise.all(queued.splice(0).map(({ input }) => sendLog(input)));
  await drain();
  assert.equal(calls.filter((c) => c.method === 'createForumTopic').length, 1);
  assert.equal(logged().length, 2);
});

test('a deleted topic is created again and the message still arrives', async (t) => {
  t.mock.method(console, 'error', () => {});
  await setup({ topics: true });
  responses.createForumTopic = { message_thread_id: 77 };
  await receive('one');
  await drain();
  responses.createForumTopic = { message_thread_id: 78 };
  failures.sendMessage = { code: 400, description: 'Bad Request: message thread not found' };
  await receive('two');
  await runTasks();
  delete failures.sendMessage;
  await drain();
  assert.equal(logged().at(-1).params.message_thread_id, 78);
  assert.match(texts().at(-1), /two/);
});

test('without the right to make topics everything goes to one feed, and the owner hears it once', async (t) => {
  t.mock.method(console, 'error', () => {});
  await setup({ topics: true });
  failures.createForumTopic = { code: 400, description: 'not enough rights' };
  await receive('one');
  await receive('two');
  await drain();
  assert.equal(logged().length, 2);
  assert.ok(logged().every((c) => c.params.message_thread_id === undefined));
  assert.equal(notices().filter((n) => n.chat_id === 1).length, 1);
});

// --- failures -------------------------------------------------------------------
test('a log failure does not stop replies, and the owner hears it once', async (t) => {
  t.mock.method(console, 'error', () => {});
  await setup({}, { welcome: { enabled: true } });
  const { tasks } = await import('sdk');
  t.mock.method(tasks, 'enqueue', async () => { throw new Error('queue down'); });
  await receive('hi');
  assert.equal(sent().length, 1);
  t.mock.restoreAll();
  t.mock.method(console, 'error', () => {});
  await receive('a');
  await receive('b');
  const real = failures;
  real.sendMessage = { code: 403 };
  await drain();
  assert.equal(calls.filter((c) => c.method === 'sendMessage' && c.params.chat_id === 1).length, 2, 'refused, so tried again');
  delete real.sendMessage;
});

test('when Telegram asks to wait, only the rest is sent later', async () => {
  await receive(undefined, { sticker: { file_id: 'st' } });
  failures.sendSticker = { code: 429, parameters: { retry_after: 7 } };
  await runTasks();
  assert.equal(queued[0].options.delay, 7);
  delete failures.sendSticker;
  calls.length = 0;
  await drain();
  assert.deepEqual(logged().map((c) => c.method), ['sendSticker']);
});

test('a group that became a supergroup is followed', async () => {
  await receive('hi');
  failures.sendMessage = { code: 400, parameters: { migrate_to_chat_id: -100777 } };
  await runTasks();
  delete failures.sendMessage;
  await drain();
  assert.equal(calls.at(-1).params.chat_id, -100777);
  assert.equal((await loadSettings(1)).get('log.chat'), -100777);
});

test('nothing is sent once the log is off or the person is no longer an owner', async () => {
  await receive('hi');
  const [task] = queued;
  setConfig({ ...base, ownerIds: [7], log: { enabled: true, chat: LOG } });
  await runTasks();
  setConfig({ ...base, ownerIds: [1], log: { enabled: false, chat: LOG } });
  queued.push(task);
  await runTasks();
  assert.equal(calls.length, 0);
});

// --- setting it up ----------------------------------------------------------------
test('choosing a private group sends a test message and switches the log on', async () => {
  reset(base);
  await connect();
  await botChat('/log');
  assert.match(JSON.stringify(notices().at(-1)), /menu:log:here.*menu:log:pick/);
  await press('menu:log:pick');
  const [[group], [channel]] = notices().at(-1).reply_markup.keyboard;
  assert.equal(group.request_chat.chat_is_channel, false);
  assert.equal(channel.request_chat.chat_is_channel, true);
  responses.getChat = { id: LOG, type: 'supergroup', title: 'Log', is_forum: true };
  await share();
  assert.equal(logged().length, 1, 'the test message');
  assert.match(notices().at(-1).text, /tell people/i);
  const settings = await loadSettings(1);
  assert.deepEqual(['chat', 'enabled', 'topics'].map((name) => settings.get(`log.${name}`)), [LOG, true, true]);
});

test('a public chat is warned about and not switched on by itself', async () => {
  reset(base);
  await connect();
  for (const extra of [{ username: 'mylog' }, { active_usernames: ['mylog'] }]) {
    responses.getChat = { id: LOG, type: 'channel', title: 'Log', ...extra };
    await share();
    assert.match(notices().at(-1).text, /public/i);
    assert.equal((await loadSettings(1)).get('log.enabled'), false);
  }
});

test('a chat the bot cannot write in is refused and not saved', async () => {
  reset(base);
  await connect();
  failures.getChat = { code: 400 };
  await share();
  assert.match(notices().at(-1).text, /could not write/i);
  assert.equal((await loadSettings(1)).get('log.chat'), null);
});

test('the private bot chat can be the log, and is never read as incoming', async () => {
  reset(base);
  await connect();
  responses.getChat = { id: 1, type: 'private', username: 'olive' };
  await press('menu:log:here');
  assert.equal((await loadSettings(1)).get('log.enabled'), true);
  await receive('hello');
  await drain();
  assert.match(notices().at(-1).text, /hello/);
  calls.length = 0;
  await deliver('message', { message_id: 5, date: 0, from: FRIEND, text: 'in the log group', chat: { id: LOG, type: 'supergroup' } });
  await receive('saved', { from: OWNER, chat: { id: 1, type: 'private' } });
  assert.deepEqual([calls.length, queued.length], [0, 0]);
});

test('only an owner can choose the log chat', async () => {
  reset(base);
  await connect();
  await share(LOG, FRIEND);
  await press('menu:log:here', FRIEND);
  assert.equal((await loadSettings(1)).get('log.chat'), null);
});

test('changing the log chat starts new topics', async () => {
  await setup({ topics: true });
  responses.createForumTopic = { message_thread_id: 77 };
  await receive('one');
  await drain();
  setConfig({ ...base, ownerIds: [1], log: { enabled: true, chat: -100900, topics: true } });
  await receive('two');
  await drain();
  assert.equal(calls.filter((c) => c.method === 'createForumTopic').length, 2);
  assert.equal((await db.select().from(chats).all())[0].topicChat, -100900);
  assert.ok(kv);
});

test('a log chat that refuses is reported to the owner once', async (t) => {
  t.mock.method(console, 'error', () => {});
  await setup({ silent: false });
  failures.sendDocument = { code: 403 };
  await receive(undefined, { document: { file_id: 'a' } });
  await receive(undefined, { document: { file_id: 'b' } });
  await drain();
  assert.equal(notices().filter((n) => n.chat_id === 1 && /message log/.test(n.text)).length, 1);
});

test('files TeleMate sent itself are copied, because it knows they do not disappear', async () => {
  responses.sendPhoto = { message_id: 900, photo: [{ file_id: 'small' }, { file_id: 'qr' }] };
  await receive('hi');
  await ownerSays('.qr hello');
  await drain();
  assert.equal(logged().at(-1).params.photo, 'qr');
});

test('retries stop after a while', async (t) => {
  t.mock.method(console, 'error', () => {});
  await receive(undefined, { sticker: { file_id: 'st' } });
  failures.sendSticker = { code: 429, parameters: { retry_after: 1 } };
  for (let i = 0; i < 12; i++) await runTasks();
  assert.equal(queued.length, 0);
});

test('edits and deletions of someone who is ignored, or of the owner when only incoming counts, stay out', async () => {
  await receive('one', { message_id: 830 });
  await ownerSays('mine', { message_id: 831 });
  setConfig({ ...base, ownerIds: [1], log: { enabled: true, chat: LOG, direction: 'incoming' } });
  queued.length = 0;
  await edit(831, 'changed', { from: OWNER });
  await remove(831);
  assert.equal(queued.length, 0);
  await press('chat:1:ignore');
  await edit(830, 'two');
  await remove(830);
  assert.equal(queued.length, 0);
});

test('the bot does not log its own messages a second time when Telegram reports them', async () => {
  await ownerSays('Ten', { sender_business_bot: { id: 9, is_bot: true, first_name: 'TeleMate' } });
  assert.equal(queued.length, 0);
});

test('a topic made by another task just before the lock is used', async () => {
  await setup({ topics: true });
  await receive('one');
  const add = kv.add;
  kv.add = async function (key, ...rest) {
    if (key.startsWith('topic:')) await db.update(chats).set({ topicId: 55, topicChat: LOG }).run();
    return add.call(this, key, ...rest);
  };
  try { await drain(); } finally { kv.add = add; }
  assert.equal(logged()[0].params.message_thread_id, 55);
  assert.ok(!calls.some((c) => c.method === 'createForumTopic'));
});
