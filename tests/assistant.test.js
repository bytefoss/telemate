import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { calls, db, failures } from 'sdk';
import { chats, notes } from '../tgcloud/schema.js';
import { en } from '../tgcloud/lib/locales/en.js';
import { ml } from '../tgcloud/lib/locales/ml.js';
import { setSetting } from '../tgcloud/lib/settings/index.js';
import {
  FRIEND, botChat, connect, cron, deliver, notices, ownerSays, press, receive, reset, sent, sentTexts, setConfig, tick,
} from './support/helpers.js';

const HOUR = 3600;
const other = (id, first_name = `P${id}`) => ({ chat: { id, type: 'private', first_name }, from: { id, first_name } });
const setup = async (values = {}) => { reset({ filter: { enabled: true }, ...values }); await connect(); };
const buttons = (params) => (params.reply_markup?.inline_keyboard ?? []).flat();
const row = () => db.select().from(chats).get();
beforeEach(() => setup());

// --- stranger filter ---
test('a stranger is asked once, and the owner gets the answer with buttons', async () => {
  await receive('hi');
  assert.match(sentTexts()[0], /who you are/);
  assert.match(sentTexts()[0], /Thanks for writing/, 'joined with the welcome');
  assert.equal(notices().length, 0);
  await receive('I am Finn, about the flat');
  assert.match(notices()[0].text, /about the flat/);
  assert.deepEqual(buttons(notices()[0]).map((b) => b.callback_data), ['chat:1:allow', 'chat:1:mute', 'chat:1:ignore']);
  assert.equal(sent().length, 2);
  await receive('hello?');
  assert.equal(sent().length, 2);
  assert.equal(notices().length, 1);
});

test('allowed, known and answered people are not asked', async () => {
  await receive('hi');
  await press('chat:1:allow');
  await receive('more');
  assert.equal(notices().length, 0);
  assert.equal(sent().length, 1);

  await setup();
  await ownerSays('hey');
  await receive('hi');
  assert.equal(sent().length, 0);
  assert.notEqual((await row()).approvedUntil, null);
});

test('a keyword answer goes before the question, but never swallows the introduction', async () => {
  await setup({ keywords: { rules: [{ match: 'contains', words: ['price'], reply: { text: 'Ten' }, cooldown: 0 }] } });
  await receive('price?');
  assert.deepEqual(sentTexts(), ['Ten']);
  await receive('hi');
  await receive('I am Finn and want the price');
  assert.equal(notices().length, 1);
  assert.equal(sent().length, 3);
  assert.notEqual(sentTexts()[2], 'Ten');
});

test('the introduction reaches the owner even when replies are paused', async () => {
  await receive('hi');
  await botChat('/pause');
  calls.length = 0;
  await receive('I am Finn');
  assert.equal(sent().length, 0);
  assert.match(notices()[0].text, /I am Finn/);
});

test('an ignored person causes no reply, alert or reminder', async () => {
  await receive('hi');
  await press('chat:1:ignore');
  calls.length = 0;
  await receive('urgent!');
  tick(5 * HOUR);
  await cron();
  assert.deepEqual(calls, []);
});

test('.approve, .tapprove and .disapprove', async () => {
  await ownerSays('.approve');
  await receive('hi');
  assert.equal(sent().length, 0);
  await ownerSays('.disapprove');
  await receive('hi');
  assert.equal(sent().length, 1);
  await setup();
  await ownerSays('.tapprove 1h');
  await receive('hi');
  assert.equal(sent().length, 0);
  tick(HOUR + 1);
  await receive('hi');
  assert.equal(sent().length, 1);
  await ownerSays('.tapprove soon');
  assert.match(notices().at(-1).text, /30m/);
});

test('Business mode does not ask', async () => {
  reset({ mode: 'business' });
  delete (await import('./support/config.js')).config.filter;
  await connect();
  await receive('hi');
  assert.doesNotMatch(sentTexts()[0], /who you are/);
});

// --- urgent alerts ---
test('urgent words and chosen people alert the owner, with a cooldown', async () => {
  await setup({ filter: { enabled: false } });
  await receive('this is URGENT, call me');
  assert.match(notices()[0].text, /call me/);
  await receive('urgent!!');
  assert.equal(notices().length, 1);
  tick(11 * 60);
  await receive('insurgent news');
  assert.equal(notices().length, 1, 'whole words only');
  await press('chat:1:alert');
  await receive('hello');
  assert.match(notices().at(-1).text, /hello/);
});

test('alerts still arrive while replies are paused, and can be turned off', async () => {
  await botChat('/pause');
  calls.length = 0;
  await receive('urgent');
  assert.equal(notices().length, 1);
  await setup({ urgent: { enabled: false } });
  await receive('urgent');
  assert.equal(notices().length, 0);
});

// --- reminders ---
test('one reminder per unanswered chat, inside the reminder hours', async () => {
  await receive('hello');
  await cron();
  assert.equal(notices().length, 0);
  tick(3 * HOUR);
  await cron();
  await cron();
  assert.equal(notices().length, 1);
  assert.match(notices()[0].text, /Finn/);
  await ownerSays('answer');
  tick(60);
  await receive('thanks');
  tick(7 * HOUR); // 22:01
  await cron();
  assert.equal(notices().length, 1, 'not at night');
  tick(11 * HOUR);
  await cron();
  assert.equal(notices().filter((n) => /waiting/i.test(n.text)).length, 2);
});

test('an answered chat gets no reminder; a private command is not an answer', async () => {
  await setup({ summary: { enabled: false } });
  await receive('hello');
  await ownerSays('hi');
  tick(4 * HOUR);
  await cron();
  assert.equal(notices().length, 0);
  await receive('one more');
  await ownerSays('.help');
  calls.length = 0;
  tick(4 * HOUR);
  await cron();
  assert.equal(notices().length, 1);
});

test('an undelivered reminder is tried again', async (t) => {
  t.mock.method(console, 'error', () => {});
  await receive('hello');
  tick(4 * HOUR);
  failures.sendMessage = { code: 403 };
  await cron();
  delete failures.sendMessage;
  calls.length = 0;
  await cron();
  assert.equal(notices().length, 1);
});

// --- daily summary ---
test('one summary a day at the chosen local time, and none when there is nothing to say', async () => {
  await setup({ reminders: { enabled: false }, summary: { time: '18:00' } });
  await cron();
  tick(6 * HOUR);
  await cron();
  assert.equal(notices().length, 0, 'nothing happened');
  await setup({ reminders: { enabled: false }, summary: { time: '18:00' } });
  await receive('hello');
  tick(5 * HOUR);
  await cron();
  assert.equal(notices().length, 0);
  tick(HOUR);
  await cron();
  tick(60);
  await cron();
  assert.equal(notices().length, 1);
  assert.match(notices()[0].text, /Finn/);
});

// --- languages ---
test('Malayalam texts cover what people see and use the same variables', () => {
  const names = (text) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
  for (const [key, text] of Object.entries(ml)) assert.deepEqual(names(text), names(en[key]), key);
  for (const key of ['welcome', 'away', 'away_reason', 'away_until', 'closed', 'filter_question', 'filter_thanks', 'faq_menu', 'afk_public', 'back_public']) assert.ok(ml[key], key);
});

test('people are answered in their Telegram language unless the owner chose one', async () => {
  const mal = { from: { ...FRIEND, language_code: 'ml' } };
  await setup({ filter: { enabled: false } });
  await receive('hi', mal);
  assert.match(sentTexts()[0], /നമസ്കാരം/);
  await ownerSays('.afk');
  assert.equal(calls.at(-1).params.text, ml.afk_public);
  await setup({ filter: { enabled: false }, language: 'en' });
  await receive('hi', mal);
  assert.match(sentTexts()[0], /Thanks/);
  await setup({ filter: { enabled: false } });
  await receive('hi', { from: { ...FRIEND, language_code: 'fr' } });
  assert.match(sentTexts()[0], /Thanks/);
  await press('chat:1:language');
  await press('chat:1:language'); // automatic -> English -> Malayalam
  await botChat('/afk');
  await receive('hi', { from: { ...FRIEND, language_code: 'fr' } });
  assert.match(sentTexts().at(-1), /നമസ്കാരം/);
});

// --- FAQ and saved answers ---
const pressFaq = (data, from = FRIEND) => deliver('callback_query', {
  id: 'cb', from, data, message: { message_id: 9, business_connection_id: 'conn-A', chat: { id: FRIEND.id, type: 'private' } },
});

test('saved answers chosen for the FAQ appear as buttons and answer the person', async () => {
  await setup({ welcome: { enabled: false }, filter: { enabled: false } });
  await receive('faq');
  assert.equal(sent().length, 0, 'no menu without answers');
  await botChat('/save Prices Ten each, {first_name}');
  await botChat('/save secret not public');
  await botChat('/faq');
  const [first] = await db.select().from(notes).all();
  await press(`menu:note_faq:${first.id}`);
  await receive('FAQ');
  assert.deepEqual(buttons(sent()[0].params).map((b) => b.text), ['prices']);
  await pressFaq(buttons(sent()[0].params)[0].callback_data);
  assert.equal(sentTexts()[1], 'Ten each, Finn');
  await receive('Prices');
  assert.equal(sentTexts()[2], 'Ten each, Finn');
});

test('FAQ buttons only work for that person and only for public answers', async () => {
  await setup({ welcome: { enabled: false }, filter: { enabled: false } });
  await receive('x');
  await botChat('/save secret not public');
  await pressFaq('faq:1:1');
  assert.equal(sent().length, 0);
  await press('menu:note_faq:1');
  await pressFaq('faq:1:1', { id: 99, first_name: 'Eve' });
  assert.equal(sent().length, 0);
  await pressFaq('faq:1:1');
  assert.equal(sent().length, 1);
  await setSetting({ ownerId: 1 }, 'faq.enabled', false);
  await pressFaq('faq:1:1');
  assert.equal(sent().length, 1);
});

test('a saved answer is only deleted after confirming, and only by its owner', async () => {
  setConfig({ ownerIds: [1, 2] });
  await botChat('/save hello Hi');
  await press('menu:note_yes:1', { id: 2, first_name: 'Two' });
  await press('menu:note_delete:1');
  assert.equal((await db.select().from(notes).all()).length, 1);
  await press('menu:note_yes:1');
  assert.equal((await db.select().from(notes).all()).length, 0);
});

test('one broken part of the minute task does not stop the others', async (t) => {
  t.mock.method(console, 'error', () => {});
  await receive('hello');
  tick(4 * HOUR);
  await db.run('DROP TABLE jobs');
  await cron();
  assert.equal(notices().length, 1);
});

test('the shipped defaults: a stranger gets one message, the owner none', async () => {
  const { config: example } = await import('../config.example.js');
  reset();
  setConfig({ ...example, ownerIds: [1] });
  await connect();
  await receive('hello', other(77));
  assert.equal(sent().length, 1);
  assert.equal(notices().length, 0);
});

test('a FAQ button in the chat of an ignored person stays silent', async () => {
  await setup({ welcome: { enabled: false }, filter: { enabled: false } });
  await receive('x');
  await botChat('/save hello Hi');
  await press('menu:note_faq:1');
  await press('chat:1:ignore');
  await pressFaq('faq:1:1');
  assert.equal(sent().length, 0);
});

test('someone the owner refused is asked again, even after a manual reply', async () => {
  await ownerSays('.disapprove');
  await ownerSays('ok');
  tick(HOUR);
  await receive('hi');
  assert.match(sentTexts()[0], /who you are/);
});

test('an introduction or alert that could not be delivered is tried with the next message', async (t) => {
  t.mock.method(console, 'error', () => {});
  await receive('hi');
  failures.sendMessage = { code: 403 };
  await receive('I am Finn, urgent');
  delete failures.sendMessage;
  calls.length = 0;
  await receive('urgent, still Finn');
  assert.equal(notices().length, 2);
});
