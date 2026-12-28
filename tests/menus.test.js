import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { calls } from 'sdk';
import { definitions } from '../tgcloud/lib/settings/definitions.js';
import { loadSettings, setSetting } from '../tgcloud/lib/settings/index.js';
import { FRIEND, botChat, connect, notices, press, receive, reset, sent, setConfig, tick } from './support/helpers.js';

const last = () => calls.filter((c) => ['sendMessage', 'editMessageText'].includes(c.method)).at(-1).params;
const buttons = (params = last()) => (params.reply_markup?.inline_keyboard ?? []).flat();
const data = () => buttons().map((b) => b.callback_data);
const explain = async (name, chat) => (await loadSettings(1, chat)).explain(name);

beforeEach(async () => { reset(); await connect(); });

test('the first /start asks for a mode, then shows the summary', async () => {
  await botChat('/start');
  assert.deepEqual(data(), ['menu:setup:personal', 'menu:setup:creator', 'menu:setup:business']);
  await press('menu:setup:business');
  assert.deepEqual(await explain('mode'), { value: 'business', source: 'owner' });
  assert.ok(data().includes('menu:setting:timezone'));
  await botChat('/start');
  assert.ok(!data().includes('menu:setup:personal'));
});

test('/start publishes the command menu for the owner only', async () => {
  await botChat('/start');
  const { params } = calls.find((c) => c.method === 'setMyCommands');
  assert.deepEqual(params.scope, { type: 'chat', chat_id: 1 });
  const names = params.commands.map((c) => c.command);
  for (const name of ['start', 'settings', 'mode', 'features', 'afk', 'pause', 'help']) assert.ok(names.includes(name), name);
  for (const c of params.commands) assert.ok(/^[a-z0-9_]{1,32}$/.test(c.command) && c.description.length <= 256 && c.description);
});

test('switching mode previews what changes and what is kept, then applies', async () => {
  await setSetting({ ownerId: 1 }, 'welcome.audience', 'known');
  await botChat('/mode');
  await press('menu:mode:business');
  assert.match(last().text, /Reply to people you know: off → on/);
  assert.match(last().text, /Who gets it: people you know/);
  assert.match(last().text, /keep/i);
  assert.equal((await explain('mode')).value, 'personal');
  await press('menu:apply:business');
  assert.equal((await explain('mode')).value, 'business');
  assert.equal((await explain('welcome.audience')).value, 'known');
});

test('every menu page opens, has a way back and only leads to pages that work', async () => {
  await botChat('/settings');
  const seen = new Set();
  const queue = data();
  while (queue.length) {
    const next = queue.shift();
    if (seen.has(next) || !/^menu:(home|group|features|more|feature|setting|modes|mode):?/.test(next)) continue;
    seen.add(next);
    const before = calls.length;
    await press(next);
    assert.ok(calls.slice(before).some((c) => c.method === 'editMessageText'), `${next} shows a page`);
    assert.ok(last().text.length <= 4096);
    if (next !== 'menu:home') assert.ok(buttons().some((b) => /Back/.test(b.text)), `${next} has Back`);
    for (const d of data()) assert.ok(d.length <= 64);
    queue.push(...data());
  }
  for (const name of Object.keys(definitions)) if (name !== 'mode' && definitions[name].type !== 'chat') assert.ok(seen.has(`menu:setting:${name}`), `${name} is reachable`);
});

test('a feature can be toggled and reset, and its page shows where the value came from', async () => {
  await press('menu:toggle:welcome.enabled');
  assert.deepEqual(await explain('welcome.enabled'), { value: false, source: 'owner' });
  await press('menu:setting:welcome.enabled');
  assert.match(last().text, /you changed/i);
  await press('menu:reset:welcome.enabled');
  assert.deepEqual(await explain('welcome.enabled'), { value: true, source: 'default' });
});

test('choices are picked with buttons', async () => {
  await press('menu:pick:welcome.audience:2');
  assert.equal((await explain('welcome.audience')).value, definitions['welcome.audience'].options[2]);
  await press('menu:pick:welcome.audience:99');
  assert.equal((await explain('welcome.audience')).value, definitions['welcome.audience'].options[2]);
});

test('texts are edited by sending them, with a preview', async () => {
  await press('menu:edit:welcome.text');
  await botChat('Hello {first_name}, from {owner_name}');
  assert.equal((await explain('welcome.text')).value, 'Hello {first_name}, from {owner_name}');
  assert.match(last().text, /Hello \S+, from Olive/);
  await botChat('something else');
  assert.equal((await explain('welcome.text')).value, 'Hello {first_name}, from {owner_name}', 'only one message is taken');
  await receive('hi');
  assert.equal(sent()[0].params.text, 'Hello Finn, from Olive');
});

test('numbers, hours and lists are checked, and a mistake can be corrected', async () => {
  await press('menu:edit:owner_pause.minutes');
  await botChat('soon');
  assert.match(last().text, /whole number/);
  await botChat('15');
  assert.equal((await explain('owner_pause.minutes')).value, 15);

  await press('menu:edit:keywords.schedule');
  await botChat('9 to 5');
  assert.equal((await explain('keywords.schedule')).source, 'default');
  await botChat('09:00-17:30');
  assert.deepEqual((await explain('keywords.schedule')).value, { from: '09:00', to: '17:30' });

  await press('menu:edit:keywords.rules');
  await botChat('[{"match":"exact"');
  assert.equal((await explain('keywords.rules')).source, 'default');
  await botChat('[{"match":"exact","words":["hi"],"reply":{"text":"yo"}}]');
  assert.equal((await explain('keywords.rules')).value[0].reply.text, 'yo');
});

test('a command or time cancels an edit', async () => {
  for (const interrupt of [() => botChat('/cancel'), () => botChat('/help'), async () => tick(601), () => press('menu:home')]) {
    await press('menu:edit:owner_name');
    await interrupt();
    await botChat('Mallory');
    assert.equal((await explain('owner_name')).source, 'default');
  }
});

test('nobody else can use the menus or answer a prompt', async () => {
  calls.length = 0;
  await press('menu:toggle:welcome.enabled', FRIEND);
  assert.deepEqual(calls.map((c) => c.method), ['answerCallbackQuery']);
  await press('menu:edit:owner_name');
  await botChat('Mallory', FRIEND);
  assert.equal((await explain('welcome.enabled')).source, 'default');
  assert.equal((await explain('owner_name')).source, 'default');
});

test('unknown or broken menu buttons change nothing', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  for (const d of ['menu:toggle:constructor', 'menu:toggle:welcome.text', 'menu:reset:nope', 'menu:apply:boss', 'menu:setup:boss', 'menu:feature:nope', 'menu:edit:nope', 'menu:__proto__', 'menu:']) {
    calls.length = 0;
    await press(d);
    assert.deepEqual(calls.map((c) => c.method), ['answerCallbackQuery'], d);
  }
  assert.equal(log.mock.callCount(), 0);
});

test('hidden features move to More features', async () => {
  await setSetting({ ownerId: 1 }, 'welcome.hidden', true);
  await botChat('/features');
  assert.ok(!data().includes('menu:feature:welcome'));
  await press('menu:more');
  assert.ok(data().includes('menu:feature:welcome'));
});

test('a feature page warns about a missing right', async () => {
  await connect({ rights: {} });
  await press('menu:feature:welcome');
  assert.match(last().text, /reply to messages/i);
});

test('wording follows the mode', async () => {
  await press('menu:feature:welcome');
  assert.match(last().text, /people/);
  await setSetting({ ownerId: 1 }, 'mode', 'business');
  await press('menu:feature:welcome');
  assert.match(last().text, /customers/);
});

test('one person can get their own feature settings', async () => {
  await receive('hello');
  await press('chat:1:features');
  assert.ok(data().includes('chat:1:f.away'));
  const states = [];
  for (let i = 0; i < 3; i++) {
    await press('chat:1:f.away');
    states.push(await explain('away.enabled', { id: 1 }));
  }
  assert.deepEqual(states, [{ value: true, source: 'chat' }, { value: false, source: 'chat' }, { value: true, source: 'default' }]);
});

test('a long list still fits in one message', async () => {
  const rules = Array.from({ length: 40 }, () => ({ match: 'exact', words: ['w'.repeat(150)], reply: { text: 'x'.repeat(300) } }));
  setConfig({ ownerIds: [1], keywords: { rules } });
  await press('menu:setting:keywords.rules');
  assert.ok(last().text.length <= 4096);
  await press('menu:edit:keywords.rules');
  assert.ok(last().text.length <= 4096);
});
