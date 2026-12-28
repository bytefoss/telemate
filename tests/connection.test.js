import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { calls, db, failures, kv, queued, responses } from 'sdk';
import { chats, connections } from '../tgcloud/schema.js';
import retrySend from '../tgcloud/tasks/retrySend.js';
import { FRIEND, OWNER, T0, botChat, connect, deliver, notices, ownerSays, press, receive, reset, sent, sentTexts, setConfig, tick } from './support/helpers.js';

const rule = { match: 'contains', words: ['price'], reply: { text: 'Ten' }, cooldown: 0 };
const all = (table) => db.select().from(table).all();

beforeEach(() => reset({ keywords: { rules: [rule] }, welcome: { enabled: false } }));

test('the owner connection is stored with its latest rights', async () => {
  await connect({ rights: {} });
  await connect({ rights: { can_reply: true } });
  const rows = await all(connections);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].rights, { can_reply: true });
});

test('a stranger connecting the bot is ignored completely', async () => {
  const stranger = { ...FRIEND, id: 99 };
  await deliver('business_connection', { id: 'conn-X', user: stranger, user_chat_id: 99, date: T0, rights: { can_reply: true }, is_enabled: true });
  assert.equal((await all(connections)).length, 0);
  responses.getBusinessConnection = { id: 'conn-X', user: stranger, user_chat_id: 99, date: T0, rights: { can_reply: true }, is_enabled: true };
  await receive('price', { business_connection_id: 'conn-X' });
  assert.deepEqual(sent(), []);
  assert.equal((await all(chats)).length, 0);
});

test('with no owner set, the user is shown their ID and nothing is stored', async () => {
  setConfig({ ownerIds: [] });
  await botChat('/start');
  assert.match(notices()[0].text, /\b1\b/);
  await deliver('business_connection', { id: 'c', user: OWNER, user_chat_id: 1, date: T0, rights: {}, is_enabled: true });
  assert.equal((await all(connections)).length, 0);
});

test('an owner removed from config loses access to an existing connection', async () => {
  await connect();
  setConfig({ ownerIds: [2], keywords: { rules: [rule] } });
  await receive('price');
  await botChat('/pause');
  assert.deepEqual(calls, []);
});

test('a connection made before deployment is looked up on first message', async () => {
  responses.getBusinessConnection = { id: 'conn-A', user: OWNER, user_chat_id: 1, date: T0, rights: { can_reply: true }, is_enabled: true };
  await receive('price');
  assert.deepEqual(sentTexts(), ['Ten']);
});

test('a disabled connection sends nothing', async () => {
  await connect();
  await connect({ enabled: false });
  await receive('price');
  assert.deepEqual(sent(), []);
});

test('replies carry the connection ID and the chat ID', async () => {
  await connect();
  await receive('price');
  assert.deepEqual(sent()[0].params, { business_connection_id: 'conn-A', chat_id: FRIEND.id, text: 'Ten' });
});

test('without the reply right nothing is sent and the owner is told once', async () => {
  const warnings = () => notices().filter((n) => /permission/.test(n.text)).length;
  await deliver('business_connection', { id: 'conn-A', user: OWNER, user_chat_id: 1, date: T0, rights: {}, is_enabled: true });
  assert.equal(warnings(), 1);
  await receive('price');
  await receive('price');
  assert.deepEqual(sent(), []);
  assert.equal(warnings(), 1);
  await connect({ rights: { can_reply: true } });
  await connect({ rights: {} });
  await receive('price');
  assert.equal(warnings(), 1, 'told again after the right was granted and removed');
});

test('a warning that could not be delivered is tried again', async (t) => {
  t.mock.method(console, 'error', () => {});
  failures.sendMessage = { code: 403 };
  await connect({ rights: {} });
  delete failures.sendMessage;
  await receive('price');
  assert.equal(notices().length, 1);
});

test('a repeated update is handled once', async () => {
  await connect();
  const message = { message_id: 5, date: T0, business_connection_id: 'conn-A', from: FRIEND, text: 'price', chat: { id: FRIEND.id, type: 'private' } };
  await deliver('business_message', message, 777);
  await deliver('business_message', message, 777);
  assert.equal(sent().length, 1);
});

test('reconnecting under a new ID keeps the people, and the old one is switched off', async () => {
  await connect();
  await receive('hello');
  await connect({ id: 'conn-B' });
  await receive('price', { business_connection_id: 'conn-B' });
  const people = await all(chats);
  assert.equal(people.length, 1);
  assert.equal(people[0].connectionId, 'conn-B');
  assert.deepEqual((await all(connections)).filter((c) => c.enabled).map((c) => c.id), ['conn-B']);
});

test('two owners with the same chat ID have separate chats', async () => {
  const second = { id: 2, first_name: 'Two' };
  setConfig({ filter: { enabled: false }, ownerIds: [1, 2], welcome: { enabled: false } });
  await connect();
  await connect({ id: 'conn-2', user: second });
  await receive('a');
  await receive('b', { business_connection_id: 'conn-2' });
  assert.equal((await all(chats)).length, 2);
});

test('a rate limit queues one delayed retry, which is sent later', async () => {
  await connect();
  failures.sendMessage = { code: 429, parameters: { retry_after: 7 } };
  await receive('price');
  assert.equal(queued.length, 1);
  assert.deepEqual([queued[0].name, queued[0].options], ['retrySend', { delay: 7 }]);
  delete failures.sendMessage;
  calls.length = 0;
  await retrySend(queued[0].input);
  assert.deepEqual(sentTexts(), ['Ten']);
});

test('retries stop after three attempts', async (t) => {
  t.mock.method(console, 'error', () => {});
  await connect();
  failures.sendMessage = { code: 429, parameters: { retry_after: 1 } };
  await receive('price');
  for (let i = 0; i < queued.length && i < 10; i++) await retrySend(queued[i].input);
  assert.equal(queued.length, 3);
});

test('a retry is dropped when the owner answered in the meantime', async () => {
  await connect();
  failures.sendMessage = { code: 429, parameters: { retry_after: 7 } };
  await receive('price');
  delete failures.sendMessage;
  await ownerSays('I am here');
  calls.length = 0;
  await retrySend(queued[0].input);
  assert.deepEqual(sent(), []);
});

test('a late send after the window closed goes to the owner instead', async () => {
  await connect();
  failures.sendMessage = { code: 429, parameters: { retry_after: 7 } };
  await receive('price');
  delete failures.sendMessage;
  calls.length = 0;
  tick(86_401);
  await retrySend(queued[0].input);
  assert.deepEqual(sent(), []);
  assert.match(notices()[0].text, /Ten/);
});

test('a refused send does not crash the handler or log message text', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  await connect();
  failures.sendMessage = { code: 400, description: 'Bad Request: near "price secret"' };
  await receive('price secret');
  const logged = JSON.stringify(log.mock.calls.map((c) => c.arguments));
  assert.match(logged, /sendMessage/);
  assert.doesNotMatch(logged, /secret/);
});

test('if the key-value store is down, nothing is auto-sent', async (t) => {
  t.mock.method(console, 'error', () => {});
  await connect();
  kv.down = true;
  await receive('price');
  assert.deepEqual(sent(), []);
});

test('only the owner can use the bot chat and buttons', async () => {
  await connect();
  await receive('hello');
  for (const text of ['/start', '/status', '/pause', '/away']) await botChat(text, FRIEND);
  await press('chat:1:mute', FRIEND);
  assert.deepEqual(notices(), []);
  assert.deepEqual(calls.filter((c) => c.method === 'editMessageText'), []);
  await receive('price');
  assert.deepEqual(sentTexts(), ['Ten']);
});

test('one owner cannot press buttons for a chat of another owner', async () => {
  const second = { id: 2, first_name: 'Two' };
  setConfig({ filter: { enabled: false }, ownerIds: [1, 2], keywords: { rules: [rule] }, welcome: { enabled: false } });
  await connect();
  await receive('hello');
  await press('chat:1:mute', second);
  await receive('price');
  assert.deepEqual(sentTexts(), ['Ten']);
});
