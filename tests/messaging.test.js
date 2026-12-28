import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { calls, db, failures, queued, web, fetched } from 'sdk';
import { jobs, messages } from '../tgcloud/schema.js';
import { loadSettings } from '../tgcloud/lib/settings/index.js';
import { FRIEND, OWNER, botChat, clock, connect, cron, notices, ownerSays, press, receive, reset, runTasks, sent, sentTexts, setConfig, tick } from './support/helpers.js';

const HOUR = 3600;
const ALL = { can_reply: true, can_delete_all_messages: true };
const setup = async (values = {}, rights = ALL) => {
  reset({ welcome: { enabled: false }, ...values });
  await connect({ rights });
  await receive('hello', { message_id: 500 });
  calls.length = 0;
};
const of = (method) => calls.filter((c) => c.method === method);
const last = () => notices().at(-1);
const reply = (text, extra) => ({ reply_to_message: { message_id: 500, from: FRIEND, text, ...extra } });
const allJobs = () => db.select().from(jobs).all();
beforeEach(() => setup());

// --- people ---
test('.mute stops automatic replies here, .mute off starts them', async () => {
  await setup({ keywords: { rules: [{ match: 'contains', words: ['price'], reply: { text: 'Ten' }, cooldown: 0 }] } });
  await ownerSays('.mute');
  await receive('price');
  assert.equal(sent().length, 0);
  await ownerSays('.mute off');
  await receive('price');
  assert.equal(sent().length, 1);
});

test('.ignore and .ignore off', async () => {
  await ownerSays('.ignore');
  calls.length = 0;
  await receive('urgent');
  assert.deepEqual(calls, []);
  await ownerSays('.ignore off');
  calls.length = 0;
  await receive('urgent');
  assert.equal(notices().length, 1);
});

// --- saved answers ---
test('.save, .get, .notes and .delnote', async () => {
  await ownerSays('.save Bank Pay to {owner_name}');
  await ownerSays('.save quote', reply('quoted text'));
  await ownerSays('.notes');
  assert.match(last().text, /bank[\s\S]*quote/);
  assert.equal(sent().length + of('editMessageText').length, 0, 'managing answers is private');
  await ownerSays('.get bank');
  assert.equal(of('editMessageText')[0].params.text, 'Pay to Olive');
  await ownerSays('.get nothing');
  assert.match(last().text, /nothing/);
  await ownerSays('.delnote bank');
  await ownerSays('.get bank');
  assert.equal(of('editMessageText').length, 1);
  await ownerSays('.save');
  assert.match(last().text, /\.save/);
});

test('media is saved only from the owner\'s own messages', async () => {
  const photo = [{ file_id: 'small' }, { file_id: 'big' }];
  await ownerSays('.save card', reply(undefined, { photo }));
  assert.match(last().text, /your own/i);
  await ownerSays('.save card', reply(undefined, { from: OWNER, photo, caption: 'My card' }));
  await ownerSays('.get card');
  assert.equal(of('sendPhoto')[0].params.photo, 'big');
  assert.equal(of('sendPhoto')[0].params.caption, 'My card');
});

// --- quick rules ---
test('.filter adds a rule that .filters lists and .stop removes', async () => {
  await setup({ keywords: { rules: [{ match: 'exact', words: ['old'], reply: { text: 'Old' }, cooldown: 0 }] } });
  await ownerSays('.filter price Ten each');
  await ownerSays('.filter "opening hours" Nine to six');
  await receive('what is the PRICE');
  await receive('your opening hours?');
  await receive('old');
  assert.deepEqual(sentTexts(), ['Ten each', 'Nine to six', 'Old']);
  await ownerSays('.filters');
  assert.match(last().text, /price[\s\S]*opening hours/);
  await ownerSays('.stop price');
  assert.deepEqual((await loadSettings(1)).get('keywords.added').map((r) => r.words[0]), ['opening hours']);
  await ownerSays('.stop price');
  assert.match(last().text, /price/);
});

// --- scheduled messages ---
test('.schedule sends once at its time and never twice', async () => {
  await ownerSays('.schedule 2h Call me');
  assert.match(last().text, /14:00/);
  await cron();
  assert.equal(sent().length, 0);
  tick(2 * HOUR);
  await Promise.all([cron(), cron()]);
  await cron();
  assert.deepEqual(sentTexts(), ['Call me']);
  assert.deepEqual(await allJobs(), []);
});

test('a scheduled message whose window has closed goes to the owner', async () => {
  await ownerSays('.schedule 25h Call me');
  tick(25 * HOUR);
  await cron();
  assert.equal(sent().length, 0);
  assert.ok(notices().some((n) => /24 hours[\s\S]*Call me/.test(n.text)));
});

test('rights are checked again at send time', async () => {
  await ownerSays('.schedule 2h Call me');
  await connect({ rights: {} });
  tick(2 * HOUR);
  await cron();
  assert.equal(sent().length, 0);
  assert.ok(notices().some((n) => /Call me/.test(n.text)));
});

test('a much delayed message is handed to the owner instead', async () => {
  await ownerSays('.schedule 1h Call me now');
  tick(3 * HOUR);
  await cron();
  assert.equal(sent().length, 0);
  assert.ok(notices().some((n) => /Call me now/.test(n.text)));
  assert.deepEqual(await allJobs(), []);
});

test('a daily message repeats, and can be listed and cancelled', async () => {
  await ownerSays('.schedule daily 13:00 Drink water');
  tick(HOUR);
  await cron();
  await cron();
  assert.equal(sent().length, 1);
  tick(23 * HOUR);
  await receive('ok');
  tick(HOUR);
  await cron();
  assert.equal(sent().length, 2);
  await ownerSays('.schedule list');
  const [{ id }] = await allJobs();
  assert.match(last().text, new RegExp(`${id}[\\s\\S]*Drink water`));
  await ownerSays(`.schedule cancel ${id}`);
  assert.deepEqual(await allJobs(), []);
  await ownerSays('.schedule cancel 99');
  assert.match(last().text, /99/);
});

test('one owner cannot cancel or see the messages of another', async () => {
  await ownerSays('.schedule 2h Secret');
  setConfig({ ownerIds: [1, 2] });
  const two = { id: 2, first_name: 'Two' };
  await botChat('/schedule list', two);
  await botChat('/schedule cancel 1', two);
  assert.equal((await allJobs()).length, 1);
  assert.ok(!notices().some((n) => n.chat_id === 2 && /Secret/.test(n.text)));
});

test('a job interrupted halfway is reported, not sent again', async () => {
  await ownerSays('.schedule 1h Call me');
  await db.update(jobs).set({ status: 'running' }).run();
  tick(HOUR + 700);
  await cron();
  assert.equal(sent().length, 0);
  assert.ok(notices().some((n) => /may have been sent[\s\S]*Call me/i.test(n.text)));
  assert.deepEqual(await allJobs(), []);
});

test('.sdm turns the command into the text and deletes it later', async () => {
  await ownerSays('.sdm 10m The code is 42', { message_id: 77 });
  assert.equal(of('editMessageText')[0].params.text, 'The code is 42');
  tick(601);
  await cron();
  assert.deepEqual(of('deleteBusinessMessages')[0].params, { business_connection_id: 'conn-A', message_ids: [77] });
});

test('.sdm needs the delete right and a time Telegram allows', async () => {
  await ownerSays('.sdm 3d hi');
  await ownerSays('.sdm hi');
  assert.equal(notices().length, 2);
  await setup({}, { can_reply: true });
  await ownerSays('.sdm 10m hi');
  assert.match(last().text, /delete messages/);
  assert.equal(sent().length + of('editMessageText').length, 0);
});

test('a failed deletion is reported', async (t) => {
  t.mock.method(console, 'error', () => {});
  await ownerSays('.sdm 10m hi');
  failures.deleteBusinessMessages = { code: 400 };
  tick(601);
  await cron();
  assert.match(last().text, /delete/i);
});

test('a deletion that was cut off is tried again', async () => {
  await ownerSays('.sdm 10m hi');
  await db.update(jobs).set({ status: 'running' }).run();
  tick(1201);
  await cron();
  assert.equal(of('deleteBusinessMessages').length, 1);
  assert.deepEqual(await allJobs(), []);
});

test('a rate-limited .sdm is still deleted after the retry', async () => {
  await setup({ commands: { result: 'delete' } });
  failures.sendMessage = { code: 429, parameters: { retry_after: 5 } };
  await ownerSays('.sdm 10m hi');
  delete failures.sendMessage;
  await runTasks();
  assert.equal((await allJobs()).filter((j) => j.kind === 'delete').length, 1);
});

// --- deleting ---
test('.del removes the replied message and the command', async () => {
  await ownerSays('.del', { message_id: 501, ...reply('hello') });
  assert.deepEqual(of('deleteBusinessMessages').flatMap((c) => c.params.message_ids).sort(), [500, 501]);
  await ownerSays('.del');
  assert.match(last().text, /reply/i);
});

test('.purge asks first, then deletes exactly what it showed, once', async () => {
  for (const id of [510, 511, 512]) await receive('x', { message_id: id });
  await ownerSays('.purge', { message_id: 513, reply_to_message: { message_id: 511, from: FRIEND, text: 'x' } });
  assert.ok(!of('deleteBusinessMessages').some((c) => c.params.message_ids.includes(511)));
  const [yes, no] = last().reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
  assert.match(last().text, /2 messages/);
  await receive('new', { message_id: 514 });
  calls.length = 0;
  setConfig({ ownerIds: [1, 2] });
  await press(yes, { id: 2, first_name: 'Two' });
  await press(yes, FRIEND);
  assert.equal(of('deleteBusinessMessages').length, 0);
  await press(yes);
  await press(yes);
  assert.equal(of('deleteBusinessMessages').length, 1);
  assert.deepEqual(of('deleteBusinessMessages')[0].params.message_ids.sort(), [511, 512]);
  assert.ok(no);
});

test('.purgeme takes only the owner\'s messages, and one needs no confirmation', async () => {
  await ownerSays('a', { message_id: 510 });
  await receive('b', { message_id: 511 });
  await ownerSays('c', { message_id: 512 });
  await ownerSays('.purgeme 1', { message_id: 513 });
  assert.deepEqual(of('deleteBusinessMessages').flatMap((c) => c.params.message_ids).sort(), [512, 513]);
  await ownerSays('.purgeme 5', { message_id: 514 });
  await ownerSays('d', { message_id: 515 });
  await ownerSays('e', { message_id: 516 });
  await ownerSays('.purgeme 5', { message_id: 517 });
  assert.match(last().text, /2 messages/);
  const no = last().reply_markup.inline_keyboard.flat()[1].callback_data;
  const yes = last().reply_markup.inline_keyboard.flat()[0].callback_data;
  calls.length = 0;
  await press(no);
  await press(yes);
  assert.equal(of('deleteBusinessMessages').length, 0);
});

test('message IDs are kept for 48 hours, without text', async () => {
  assert.deepEqual(Object.keys((await db.select().from(messages).all())[0]).sort(), ['chatId', 'id', 'key', 'messageId', 'mine', 'sentAt']);
  tick(48 * HOUR + 1);
  await cron();
  assert.equal((await db.select().from(messages).all()).length, 0);
});

// --- editing and sending ---
test('.sed fixes the owner\'s own message', async () => {
  await ownerSays('.sed teh/the', { message_id: 78, reply_to_message: { message_id: 70, from: OWNER, text: 'teh cat, teh dog' } });
  assert.deepEqual([of('editMessageText')[0].params.message_id, of('editMessageText')[0].params.text], [70, 'the cat, the dog']);
  assert.deepEqual(of('deleteBusinessMessages')[0].params.message_ids, [78]);
  for (const extra of [reply('teh'), {}, { reply_to_message: { message_id: 70, from: OWNER, text: 'fine' } }]) await ownerSays('.sed teh/the', extra);
  assert.equal(notices().length, 3);
  assert.equal(of('editMessageText').length, 1);
});

test('.poll, .button and games', async () => {
  await ownerSays('.poll Lunch? | Rice | Dosa');
  assert.deepEqual(of('sendPoll')[0].params.options, [{ text: 'Rice' }, { text: 'Dosa' }]);
  await ownerSays('.poll Lunch?');
  assert.match(last().text, /\|/);
  await ownerSays('.button Our menu | Open https://example.com/a');
  assert.deepEqual(of('editMessageText')[0].params.reply_markup.inline_keyboard, [[{ text: 'Open', url: 'https://example.com/a' }]]);
  await ownerSays('.button x | Open javascript:alert(1)');
  assert.equal(of('editMessageText').length, 1);
  await ownerSays('.dart');
  assert.equal(of('sendDice')[0].params.emoji, '🎯');
});

test('games are off in Creator and Business mode', async () => {
  await setup({ mode: 'business' });
  await ownerSays('.dart');
  assert.equal(of('sendDice').length, 0);
});

test('.location takes coordinates or a place', async () => {
  web['geocoding-api'] = { results: [{ name: 'Kochi', country: 'Japan', latitude: 33, longitude: 133, population: 332059 }, { name: 'Kochi', country: 'India', latitude: 9.94, longitude: 76.26, population: 633553 }] };
  await ownerSays('.location 10.5, 76.2');
  await runTasks();
  assert.equal(of('sendLocation')[0].params.latitude, 10.5);
  await ownerSays('.location Kochi');
  await runTasks();
  assert.equal(of('sendLocation')[1].params.latitude, 9.94);
  await ownerSays('.location 95, 200');
  await runTasks();
  assert.equal(of('sendLocation').length, 2);
});

// --- from the bot chat ---
test('chat commands run privately from the bot chat with a username', async () => {
  await receive('hello', { chat: { id: FRIEND.id, type: 'private', first_name: 'Finn', username: 'Finn_1' } });
  await botChat('/save bank Pay here');
  await botChat('/get @finn_1 bank');
  assert.deepEqual(sentTexts(), ['Pay here']);
  assert.match(last().text, /Finn/);
  await botChat('/schedule @finn_1 1h Later');
  assert.equal((await allJobs()).length, 1);
  await botChat('/ignore @nobody_here');
  assert.match(last().text, /nobody_here/);
  await botChat('/ignore');
  assert.match(last().text, /@/);
  await botChat('/get bank');
  assert.equal(last().text, 'Pay here');
  assert.equal(sent().length, 1);
});

// --- translation ---
test('.tl is off until switched on, and answers privately about the other person\'s text', async () => {
  await ownerSays('.tl en', reply('buenos dias'));
  assert.equal(queued.length + fetched.length, 0);
  await setup({ translate: { enabled: true } });
  web.mymemory = { responseData: { translatedText: 'Good morning', detectedLanguage: 'es' }, responseStatus: 200 };
  await ownerSays('.tl en', reply('buenos dias'));
  await runTasks();
  assert.match(last().text, /Good morning/);
  assert.equal(of('editMessageText').length, 0);
  await ownerSays('.tl en buenos dias');
  await runTasks();
  assert.equal(of('editMessageText')[0].params.text, 'Good morning');
});

test('a rate-limited lookup or crash in a queued command stays private', async (t) => {
  t.mock.method(console, 'error', () => {});
  web['geocoding-api'] = new TypeError('down');
  await ownerSays('.location Kochi');
  await connect({ rights: ALL, enabled: false });
  await runTasks();
  assert.equal(sent().length, 0, 'the connection ended in between');
});

test('a queued command of someone who is no longer an owner does nothing', async () => {
  await ownerSays('.location 1, 2');
  setConfig({ ownerIds: [7] });
  await runTasks();
  assert.equal(calls.length, 0);
});

test('purge without the delete right, or when Telegram refuses, says so', async (t) => {
  t.mock.method(console, 'error', () => {});
  failures.deleteBusinessMessages = { code: 400 };
  await ownerSays('.del', reply('hello'));
  assert.match(last().text, /refused/);
  await setup({}, { can_reply: true });
  await ownerSays('.del', reply('hello'));
  assert.match(last().text, /delete messages/);
  assert.equal(of('deleteBusinessMessages').length, 0);
});

test('one owner cannot run a queued command in a chat of another', async () => {
  setConfig({ ownerIds: [1, 2] });
  queued.push({ name: 'runCommand', input: { where: 'chat', ownerId: 2, chatRowId: 1, name: 'location', args: '1, 2', message: { message_id: 1, chat: { id: 50 }, from: { id: 2 } } } });
  await runTasks();
  assert.deepEqual(calls, []);
});

test('answering with a command counts as an answer', async () => {
  await ownerSays('.save bank Pay here');
  await ownerSays('.get bank');
  tick(4 * HOUR);
  calls.length = 0;
  await cron();
  assert.deepEqual(notices(), []);
});

test('a timed deletion without the right any more is not attempted', async () => {
  await ownerSays('.sdm 10m hi');
  await connect({ rights: { can_reply: true } });
  tick(601);
  await cron();
  assert.equal(of('deleteBusinessMessages').length, 0);
  assert.ok(notices().some((n) => /could not delete/.test(n.text)));
});
