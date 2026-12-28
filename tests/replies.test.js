import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { calls, db, failures } from 'sdk';
import { chats } from '../tgcloud/schema.js';
import { setSetting } from '../tgcloud/lib/settings/index.js';
import { FRIEND, OWNER, botChat, connect, notices, ownerSays, press, receive, reset, sent, sentTexts, setConfig, tick } from './support/helpers.js';

const price = { match: 'contains', words: ['price'], reply: { text: 'Ten, {first_name}' }, cooldown: 0 };
const setup = async (values = {}) => {
  reset({ keywords: { rules: [price] }, welcome: { text: 'Welcome {first_name}, from {owner_name}' }, ...values });
  await connect();
};
const people = () => db.select().from(chats).all();

beforeEach(() => setup());

// --- welcome ---
test('a new person is welcomed once', async () => {
  await receive('hello');
  await receive('hello again');
  assert.deepEqual(sentTexts(), ['Welcome Finn, from Olive']);
});

test('no welcome when the owner wrote first', async () => {
  await ownerSays('Hi Finn');
  tick(3600);
  await receive('hello');
  assert.deepEqual(sent(), []);
});

test('a keyword answer replaces the welcome, so only one message is sent', async () => {
  await receive('price?');
  assert.deepEqual(sentTexts(), ['Ten, Finn']);
});

test('welcome can be turned off', async () => {
  await setup({ welcome: { enabled: false } });
  await receive('hello');
  assert.deepEqual(sent(), []);
});

// --- away ---
test('away replies once per cooldown and stops with /back', async () => {
  await setup({ welcome: { enabled: false }, away: { cooldown_minutes: 60 } });
  await botChat('/away in a meeting');
  await receive('hello');
  await receive('anyone?');
  assert.equal(sent().length, 1);
  assert.match(sentTexts()[0], /in a meeting/);
  tick(3601);
  await receive('still there?');
  assert.equal(sent().length, 2);
  await botChat('/back');
  tick(3601);
  await receive('hello?');
  assert.equal(sent().length, 2);
});

test('a new away period replies again without waiting for the old cooldown', async () => {
  await botChat('/away');
  await receive('one');
  await botChat('/back');
  tick(5);
  await botChat('/away');
  await receive('two');
  assert.equal(sent().length, 2);
});

test('away with a duration says when the owner is back, then ends by itself', async () => {
  await setup({ welcome: { enabled: false } });
  await botChat('/away 2h');
  await receive('hello');
  assert.match(sentTexts()[0], /14:00/);
  tick(2 * 3600 + 1);
  await receive('hello');
  assert.equal(sent().length, 1);
});

test('a failed away message does not use up the cooldown', async (t) => {
  t.mock.method(console, 'error', () => {});
  await setup({ welcome: { enabled: false } });
  await botChat('/away');
  failures.sendMessage = { code: 500 };
  await receive('one');
  delete failures.sendMessage;
  calls.length = 0;
  await receive('two');
  assert.equal(sent().length, 1);
});

// --- keywords ---
test('rule cooldown is per chat', async () => {
  await setup({ welcome: { enabled: false }, keywords: { rules: [{ ...price, cooldown: 60 }] } });
  await receive('price');
  await receive('price');
  await receive('price', { from: { ...FRIEND, id: 51 }, chat: { id: 51, type: 'private' } });
  assert.equal(sent().length, 2);
  tick(61);
  await receive('price');
  assert.equal(sent().length, 3);
});

test('media and button replies use the matching method', async () => {
  await setup({ keywords: { rules: [{ ...price, reply: { text: 'Menu', media: { type: 'photo', file: 'AgAC' }, buttons: [[{ text: 'Shop', url: 'https://example.com' }]] } }] } });
  await receive('price');
  assert.equal(sent()[0].method, 'sendPhoto');
  assert.deepEqual(sent()[0].params, {
    business_connection_id: 'conn-A', chat_id: FRIEND.id, photo: 'AgAC', caption: 'Menu',
    reply_markup: { inline_keyboard: [[{ text: 'Shop', url: 'https://example.com' }]] },
  });
});

test('captions are matched too', async () => {
  await receive(undefined, { caption: 'price of this?' });
  assert.deepEqual(sentTexts(), ['Ten, Finn']);
});

test('an expanded reply never exceeds the Telegram limit', async () => {
  await setup({ keywords: { rules: [{ ...price, reply: { text: '{first_name}'.repeat(300) } }] } });
  await receive('price', { chat: { id: FRIEND.id, type: 'private', first_name: 'F'.repeat(60) } });
  assert.equal(sentTexts()[0].length, 4096);
});

// --- loop prevention ---
test('never replies to the owner, bots, automatic messages, its own messages or Telegram itself', async () => {
  await setup({ owner_pause: { minutes: 0 } }); // a pause would hide the later cases
  await ownerSays('price');
  await ownerSays('price', { sender_business_bot: { id: 900, is_bot: true, first_name: 'B' } });
  await receive('price', { is_from_offline: true });
  await receive('price', { from: { ...FRIEND, is_bot: true } });
  await receive('price', { from: { id: 777000, is_bot: false, first_name: 'Telegram' }, chat: { id: 777000, type: 'private' } });
  await receive('price', { chat: { id: -5, type: 'group' } });
  assert.deepEqual(sent(), []);
});

test('a runaway conversation is cut off by the hourly limit', async () => {
  await setup({ auto_reply: { max_per_hour: 3 } });
  for (let i = 0; i < 10; i++) await receive('price');
  assert.equal(sent().length, 3);
  tick(3601);
  await receive('price');
  assert.equal(sent().length, 4);
});

// --- pause ---
test('a manual reply pauses the chat for the configured time', async () => {
  await setup({ owner_pause: { minutes: 10 } });
  await receive('price');
  await ownerSays('I will handle this');
  await receive('price');
  assert.equal(sent().length, 1);
  tick(601);
  await receive('price');
  assert.equal(sent().length, 2);
});

test('commands, the bot and automatic messages do not pause the chat', async () => {
  await receive('price');
  await ownerSays('.help');
  await ownerSays('sent by bot', { sender_business_bot: { id: 900, is_bot: true, first_name: 'B' } });
  await ownerSays('greeting', { is_from_offline: true });
  await receive('price');
  assert.equal(sent().length, 2);
});

test('text such as "..." is a normal reply and does pause', async () => {
  await ownerSays('...');
  await receive('price');
  assert.deepEqual(sent(), []);
});

test('pause on reply can be turned off', async () => {
  await setup({ owner_pause: { minutes: 0 } });
  await ownerSays('hi');
  await receive('price');
  assert.equal(sent().length, 1);
});

test('/pause stops everything, a duration ends by itself, /resume restarts', async () => {
  await botChat('/pause');
  await receive('price');
  assert.deepEqual(sent(), []);
  await botChat('/resume');
  await receive('price');
  assert.equal(sent().length, 1);
  await botChat('/pause 1h');
  await receive('price');
  assert.equal(sent().length, 1);
  tick(3601);
  await receive('price');
  assert.equal(sent().length, 2);
});

test('/pause with a bad duration changes nothing and explains', async () => {
  await botChat('/pause soon');
  assert.match(notices().at(-1).text, /30m/);
  await receive('price');
  assert.equal(sent().length, 1);
});

// --- one chat ---
test('Manage Bot opens the panel of that chat, whose buttons work', async () => {
  await receive('hello');
  calls.length = 0;
  await botChat(`/start bizChat${FRIEND.id}`);
  const panel = notices()[0];
  assert.match(panel.text, /Finn/);
  const data = panel.reply_markup.inline_keyboard.flat().map((b) => b.callback_data);
  assert.deepEqual(data, ['chat:1:pause', 'chat:1:mute', 'chat:1:known', 'chat:1:ignore', 'chat:1:alert', 'chat:1:language', 'chat:1:record', 'chat:1:features']);

  const replies = async () => { calls.length = 0; await receive('price'); return sent().length; };
  await press('chat:1:pause');
  assert.equal(calls.at(-1).method, 'editMessageText');
  assert.equal(await replies(), 0);
  await press('chat:1:resume');
  assert.equal(await replies(), 1);
  await press('chat:1:mute');
  assert.equal(await replies(), 0);
  await press('chat:1:unmute');
  assert.equal(await replies(), 1);
  await press('chat:1:known');
  assert.equal((await people())[0].known, true);
});

test('every button press is answered, even a broken one', async () => {
  for (const data of ['chat:1:pause', 'chat:999:pause', 'nonsense']) {
    calls.length = 0;
    await press(data);
    assert.equal(calls.filter((c) => c.method === 'answerCallbackQuery').length, 1, data);
  }
});

test('known people get away messages but no other auto-replies, except in Business mode', async () => {
  await receive('hello');
  await press('chat:1:known');
  calls.length = 0;
  await receive('price');
  assert.deepEqual(sent(), []);
  await botChat('/away');
  await receive('hello');
  assert.equal(sent().length, 1);
  await botChat('/back');
  await setSetting({ ownerId: OWNER.id }, 'mode', 'business');
  await receive('price');
  assert.equal(sent().length, 2);
});

test('/status reports the state and config mistakes', async () => {
  setConfig({ ownerIds: [1], timezone: 'Mars/Base' });
  await botChat('/pause');
  await botChat('/status');
  const { text } = notices().at(-1);
  for (const part of [/connected/i, /paused/i, /12:00/, /timezone/]) assert.match(text, part);
});

test('a broken feature does not stop the next one', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  await botChat('/away');
  const { findFeature } = await import('../tgcloud/lib/features/index.js');
  t.mock.method(findFeature('keywords'), 'plan', () => { throw new Error('boom'); });
  await receive('price');
  assert.equal(sent().length, 1);
  assert.equal(log.mock.callCount(), 1);
});
