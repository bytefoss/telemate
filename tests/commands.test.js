import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { calls, db, failures, queued } from 'sdk';
import { chats } from '../tgcloud/schema.js';
import retrySend from '../tgcloud/tasks/retrySend.js';
import { setSetting } from '../tgcloud/lib/settings/index.js';
import { FRIEND, botChat, connect, notices, ownerSays, receive, reset, sent, sentTexts, tick } from './support/helpers.js';

const price = { match: 'contains', words: ['price'], reply: { text: 'Ten' }, cooldown: 0 };
const ALL = { can_reply: true, can_delete_all_messages: true };
const setup = async (values = {}, rights = ALL) => {
  reset({ keywords: { rules: [price] }, welcome: { enabled: false }, ...values });
  await connect({ rights });
  await receive('hello'); // opens the 24-hour window
  calls.length = 0;
};
const of = (method) => calls.filter((c) => c.method === method);
const replies = async () => { const before = sent().length; await receive('price'); return sent().length - before; };

beforeEach(() => setup());

test('.afk edits the command into a public note and turns away messages on', async () => {
  await ownerSays('.afk lunch 30m', { message_id: 77 });
  const [edit] = of('editMessageText');
  assert.equal(edit.params.business_connection_id, 'conn-A');
  assert.equal(edit.params.chat_id, FRIEND.id);
  assert.equal(edit.params.message_id, 77);
  assert.match(edit.params.text, /lunch/);
  assert.match(edit.params.text, /12:30/);
  assert.deepEqual(sent(), []);
  await receive('hello?');
  assert.match(sentTexts()[0], /lunch/);
  await ownerSays('.back');
  tick(86000);
  await receive('hi');
  assert.equal(sent().length, 1);
});

test('when editing is refused the result is sent as a new message', async (t) => {
  t.mock.method(console, 'error', () => {});
  failures.editMessageText = { code: 400 };
  await ownerSays('.afk');
  assert.equal(sent().length, 1);
});

test('the delete style sends the result and removes the command', async () => {
  await setup({ commands: { result: 'delete' } });
  await ownerSays('.afk', { message_id: 77 });
  assert.equal(sent().length, 1);
  assert.deepEqual(of('deleteBusinessMessages')[0].params, { business_connection_id: 'conn-A', message_ids: [77] });
});

test('the delete style without the delete right still sends, and says so once', async () => {
  await setup({ commands: { result: 'delete' } }, { can_reply: true });
  await ownerSays('.afk');
  await ownerSays('.afk');
  assert.equal(sent().length, 2);
  assert.equal(of('deleteBusinessMessages').length, 0);
  assert.equal(notices().length, 1);
});

test('the private style answers only the owner', async () => {
  await setup({ commands: { result: 'private' } });
  await ownerSays('.afk');
  assert.deepEqual([sent().length, of('editMessageText').length, notices().length], [0, 0, 1]);
});

test('.pause and .resume control this chat only, answer privately and tidy up', async () => {
  await ownerSays('.pause 1h', { message_id: 77 });
  assert.equal(sent().length, 0);
  assert.equal(of('editMessageText').length, 0);
  assert.match(notices()[0].text, /Finn/);
  assert.deepEqual(of('deleteBusinessMessages')[0].params.message_ids, [77]);
  assert.equal(await replies(), 0);
  await receive('price', { chat: { id: 51, type: 'private', first_name: 'X' }, from: { id: 51, first_name: 'X' } });
  assert.equal(sent().length, 1);
  await ownerSays('.resume');
  assert.equal(await replies(), 1);
  await ownerSays('.pause');
  tick(80_000);
  assert.equal(await replies(), 0, 'without a duration it lasts until .resume');
});

test('.pause without the delete right leaves the command and does not complain', async () => {
  await setup({}, { can_reply: true });
  await ownerSays('.pause');
  assert.equal(of('deleteBusinessMessages').length, 0);
  assert.equal(notices().length, 1);
});

test('.resume warns when everything is still paused', async () => {
  await botChat('/pause');
  await ownerSays('.resume');
  assert.match(notices().at(-1).text, /\/resume/);
});

test('errors are private and never appear in the chat', async () => {
  await ownerSays('.pause soon');
  assert.equal(sent().length + of('editMessageText').length, 0);
  assert.match(notices()[0].text, /30m/);
});

test('a crashing command is reported privately and does not pause the chat', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { commands } = await import('../tgcloud/lib/commands/index.js');
  t.mock.method(commands.find((c) => c.name === 'afk'), 'run', () => { throw new Error('boom'); });
  await ownerSays('.afk');
  assert.equal(sent().length, 0);
  assert.equal(notices().length, 1);
  assert.doesNotMatch(notices()[0].text, /boom/);
  assert.equal(await replies(), 1);
});

test('nobody else can run commands', async () => {
  await receive('.pause');
  assert.equal(await replies(), 1);
  assert.deepEqual(notices(), []);
});

test('unknown commands are ordinary messages: no answer, and they pause the bot', async () => {
  for (const text of ['.hello there', '...', '.5', '. pause', '.pause!']) {
    await setup();
    await ownerSays(text);
    assert.deepEqual(calls, [], text);
    assert.equal(await replies(), 0, text);
  }
});

test('commands do not pause the bot, ignore case and accept a custom prefix', async () => {
  await ownerSays('.HELP');
  assert.equal(await replies(), 1);
  await setSetting({ ownerId: 1 }, 'command_prefix', '!');
  calls.length = 0;
  await ownerSays('!help');
  assert.equal(notices().length, 1);
  await ownerSays('.help');
  assert.equal(notices().length, 1);
});

test('messages sent by the bot or automatically never run commands', async () => {
  await ownerSays('.pause', { sender_business_bot: { id: 900, is_bot: true, first_name: 'B' } });
  await ownerSays('.pause', { is_from_offline: true });
  assert.equal(await replies(), 1);
});

test('.help lists enabled commands with the current prefix, and explains one', async () => {
  await setup({ commands: { custom: [{ name: 'menu', reply: { text: 'x' } }] }, command_prefix: '!' });
  await ownerSays('!help');
  const { text } = notices()[0];
  for (const part of ['!help', '!afk', '!back', '!pause', '!resume', '!menu']) assert.ok(text.includes(part), part);
  assert.doesNotMatch(text, /settings/);
  await ownerSays('!help afk');
  assert.match(notices()[1].text, /!afk/);
  assert.doesNotMatch(notices()[1].text, /!pause/);
});

test('turning the feature off disables chat commands but not the bot chat', async () => {
  await setup({ messaging: { enabled: false } });
  await ownerSays('.help');
  assert.deepEqual(calls, []);
  await botChat('/pause');
  tick(3600);
  assert.equal(await replies(), 0);
});

test('aliases work in both places', async () => {
  await setup({ commands: { aliases: { brb: 'afk' } } });
  await ownerSays('.brb');
  assert.equal(of('editMessageText').length, 1);
  await botChat('/brb 1h');
  assert.match(notices()[0].text, /13:00/);
});

test('custom commands send their text, media and buttons to the chat', async () => {
  const buttons = [[{ text: 'Open', url: 'https://example.com' }]];
  await setup({ commands: { custom: [
    { name: 'menu', reply: { text: 'Hi {first_name}', buttons } },
    { name: 'card', reply: { text: 'Card', media: { type: 'photo', file: 'AgAC' } } },
  ] } });
  await ownerSays('.menu');
  assert.equal(of('editMessageText')[0].params.text, 'Hi Finn');
  assert.deepEqual(of('editMessageText')[0].params.reply_markup, { inline_keyboard: buttons });
  await ownerSays('.card', { message_id: 78 });
  assert.equal(of('sendPhoto').length, 1, 'text cannot be edited into this, so it is sent');
  assert.deepEqual(of('deleteBusinessMessages')[0].params.message_ids, [78]);
});

test('custom commands need a chat, and the bot chat says so', async () => {
  await setup({ commands: { custom: [{ name: 'menu', reply: { text: 'x' } }] } });
  await botChat('/menu');
  assert.match(notices()[0].text, /chat/i);
});

test('in a chat without history a command is tried; after 24 hours of silence it is not', async () => {
  reset();
  await connect({ rights: ALL });
  await ownerSays('.afk');
  assert.equal(of('editMessageText').length, 1);
  await receive('hello');
  tick(86_401);
  calls.length = 0;
  await ownerSays('.afk');
  assert.equal(of('editMessageText').length + sent().length, 0);
  assert.equal(notices().length, 1);
});

test('a refused command result reaches the owner every time', async (t) => {
  t.mock.method(console, 'error', () => {});
  failures.editMessageText = { code: 400 };
  failures.sendPhoto = { code: 400 };
  await setup({ commands: { custom: [{ name: 'card', reply: { text: 'Card', media: { type: 'photo', file: 'bad' } } }] } });
  failures.sendPhoto = { code: 400 };
  await ownerSays('.card');
  await ownerSays('.card');
  assert.equal(notices().length, 2);
  assert.match(notices()[0].text, /Card/);
  assert.equal(of('deleteBusinessMessages').length, 0, 'the command stays when nothing was sent');
});

test('a rate-limited command result is retried even while the chat is paused', async () => {
  await setup({ commands: { result: 'delete' } });
  await ownerSays('.pause');
  failures.sendMessage = { code: 429, parameters: { retry_after: 5 } };
  await ownerSays('.afk');
  delete failures.sendMessage;
  calls.length = 0;
  await retrySend(queued[0].input);
  assert.equal(sent().length, 1);
});

test('a command as the first message still records the chat', async () => {
  reset();
  await connect({ rights: ALL });
  await ownerSays('.help');
  assert.equal((await db.select().from(chats).all()).length, 1);
});

test('a command that cannot be used, or lacks a word, says so', async () => {
  reset({ translate: { enabled: false }, information: { enabled: true } });
  await connect();
  for (const [text, reason] of [['/tl ml Hi', /Translation[\s\S]*\/features/], ['/movie Dune', /\/key omdb/], ['/del', /\.del/], ['/nosuch', /\/help/], ['/delnote', /\/delnote bank/], ['/stop', /\/stop price/], ['/stats', /no answers yet/]]) {
    await botChat(text);
    assert.match(notices().at(-1).text, reason, text);
  }
});
