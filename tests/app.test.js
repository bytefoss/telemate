import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { getTableConfig } from 'drizzle-orm/sqlite-core';
import { calls, db, EndpointError, responses, web } from 'sdk';
import { eq } from 'sdk/db';
import * as schema from '../tgcloud/schema.js';
import { definitions } from '../tgcloud/lib/settings/definitions.js';
import { loadSettings, setSetting } from '../tgcloud/lib/settings/index.js';
import { csv } from '../tgcloud/lib/core/transfer.js';
import { FRIEND, OWNER, botChat, connect, cron, notices, ownerSays, press, receive, reset, runTasks, sent, sentTexts, setConfig, tick } from './support/helpers.js';

const names = readdirSync('tgcloud/endpoints').filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3));
const endpoints = Object.fromEntries(await Promise.all(names.map(async (name) => [name, (await import(`../tgcloud/endpoints/${name}.js`)).default])));
const call = (name, input = {}, user = OWNER) => endpoints[name](input, { initData: { user } });
const refused = (promise, code) => assert.rejects(promise, (e) => e instanceof EndpointError && (!code || e.parameters?.code === code));
const quiet = { welcome: { enabled: false } };
const gina = { from: { id: 51, is_bot: false, first_name: 'Gina' }, chat: { id: 51, type: 'private', first_name: 'Gina' } };
const last = () => notices().at(-1);
const labels = (params) => params.reply_markup.inline_keyboard.flat();
const file = () => calls.filter((c) => c.method === 'sendDocument').at(-1)?.params;
const textOf = (doc) => Buffer.from(doc.document.bytes).toString();
beforeEach(async () => { reset(quiet); await connect(); });

// --- who may call ---------------------------------------------------------------------
test('every endpoint refuses anyone but an owner, whatever the client claims', async () => {
  assert.ok(names.length >= 10);
  for (const name of names) {
    await refused(call(name, { ownerId: 1, user: OWNER }, { id: 2, first_name: 'Mallory' }), 'NOT_OWNER');
    await refused(endpoints[name]({ ownerId: 1 }, {}), 'NOT_OWNER');
  }
  setConfig({});
  await assert.rejects(call('overview'), /Your Telegram ID is 1\b/);
});

test('another owner cannot reach the people, requests or notes of the first', async () => {
  await receive('Hi');
  await botChat('/save hello Hi');
  setConfig({ ownerIds: [1, 2], ...quiet });
  const two = { id: 2, first_name: 'Two' };
  await refused(call('person', { id: 1 }, two), 'NOT_FOUND');
  await refused(call('person', { id: 1, action: 'forget' }, two), 'NOT_FOUND');
  await refused(call('saveSetting', { name: 'welcome.enabled', value: true, chatId: 1 }, two), 'NOT_FOUND');
  assert.deepEqual((await call('people', {}, two)).people, []);
  assert.deepEqual((await call('notes', {}, two)).notes, []);
  await refused(call('notes', { action: 'delete', id: 1 }, two), 'NOT_FOUND');
  assert.equal((await call('notes')).notes.length, 1);
});

// --- settings -------------------------------------------------------------------------------
test('settings list every feature and setting with label, type and source', async () => {
  const { features, groups, settings } = await call('settings');
  assert.deepEqual(Object.keys(settings).sort(), Object.keys(definitions).filter((n) => !['modes.custom'].includes(n)).sort());
  assert.ok(features.every((f) => f.name && f.about && f.settings.length));
  assert.ok(groups.every((g) => g.name && g.settings.length));
  const { value, source, label, type, options } = settings.mode;
  assert.deepEqual([value, source, type, Boolean(label), options.length], ['personal', 'default', 'choice', true, 3]);
});

test('saving checks the value and shows the new source; reset goes back', async () => {
  const saved = await call('saveSetting', { name: 'welcome.text', value: 'Hey' });
  assert.deepEqual([saved.value, saved.source], ['Hey', 'owner']);
  assert.equal((await loadSettings(1)).get('welcome.text'), 'Hey');
  assert.equal((await call('saveSetting', { name: 'welcome.text', reset: true })).source, 'default');
  for (const [name, value] of [['welcome.enabled', 'yes'], ['nope', 1], ['constructor', 1], ['timezone', 'Mars'], ['auto_reply.max_per_hour', 0]]) {
    await refused(call('saveSetting', { name, value }), 'INVALID');
  }
  // These need checks of their own, so they cannot be written directly.
  for (const name of ['mode', 'modes.custom', 'log.chat']) await refused(call('saveSetting', { name, value: null }), 'INVALID');
});

test('a setting can be changed for one person only', async () => {
  await receive('Hi');
  await call('saveSetting', { name: 'welcome.enabled', value: true, chatId: 1 });
  assert.equal((await loadSettings(1)).get('welcome.enabled'), false);
  assert.equal((await call('settings', { chatId: 1 })).settings['welcome.enabled'].source, 'chat');
});

test('stored keys are never returned', async () => {
  await botChat('/key omdb topsecret');
  calls.length = 0;
  const all = [];
  for (const name of names) all.push(await call(name).catch((e) => e.message));
  for (const what of ['backup', 'mode', 'people', 'requests', 'bookings', 'stats']) { await call('exportData', { what }); all.push(textOf(file())); }
  assert.ok(!JSON.stringify([all, calls]).includes('topsecret'));
  assert.equal((await call('settings')).keys.find((k) => k.id === 'omdb').stored, true);
});

// --- control, people, work ------------------------------------------------------------------------
test('overview and the pause and away switches', async () => {
  await receive('Hi');
  const page = await call('overview');
  assert.deepEqual([page.connected, page.paused, page.away, page.waiting[0].name], [true, false, false, 'Finn']);
  await call('control', { action: 'pause' });
  await call('control', { action: 'away', reason: 'lunch 1h' });
  const later = await call('overview');
  assert.deepEqual([Boolean(later.paused), later.away.reason], [true, 'lunch']);
  await call('control', { action: 'resume' });
  await call('control', { action: 'back' });
  assert.deepEqual([(await call('overview')).paused, (await call('overview')).away], [false, false]);
  await refused(call('control', { action: 'toString' }), 'INVALID');
});

test('people can be searched and one person changed', async () => {
  await receive('Hi'); await receive('Hi', gina);
  assert.equal((await call('people')).people.length, 2);
  assert.deepEqual((await call('people', { query: 'gin' })).people.map((p) => p.name), ['Gina']);
  let person = await call('person', { id: 1, tags: ['VIP', ' new '], memo: 'Likes tea', stage: 'active' });
  assert.deepEqual([person.tags, person.memo, person.stage], [['vip', 'new'], 'Likes tea', 'active']);
  person = await call('person', { id: 1, action: 'mute' });
  assert.equal(person.muted, true);
  person = await call('person', { id: 1, action: 'known' });
  assert.equal(person.known, true);
  for (const bad of [{ stage: 'nope' }, { tags: 'x' }, { tags: [5] }, { memo: 5 }, { action: 'constructor' }]) await refused(call('person', { id: 1, ...bad }), 'INVALID');
});

test('forgetting a person removes every trace', async () => {
  reset({ ...quiet, history: { enabled: true }, ai: { enabled: true }, forms: { enabled: true, list: [{ id: 'f', title: 'F', words: ['form'], fields: [{ name: 'a', type: 'text' }] }] } });
  await connect();
  await receive('Hi'); await receive('Hi', gina);
  for (const table of Object.values(schema)) {
    const { name, columns } = getTableConfig(table);
    if (!columns.some((c) => c.name === 'chat_id') || name === 'chats') continue;
    for (const chat of [1, 2]) await db.run(`insert into ${name} (${columns.filter((c) => c.notNull && !c.autoIncrement).map((c) => c.name)}) values (${columns.filter((c) => c.notNull && !c.autoIncrement)
      .map((c) => (c.name === 'chat_id' ? chat : c.name === 'key' ? `'x${name}${chat}'` : c.getSQLType() === 'integer' ? 1 : "'[]'"))})`);
  }
  await setSetting({ chatId: 1 }, 'welcome.enabled', true);
  await call('person', { id: 1, action: 'forget' });
  for (const table of Object.values(schema)) {
    const { name, columns } = getTableConfig(table);
    const column = name === 'chats' ? 'id' : 'chat_id';
    if (!columns.some((c) => c.name === column) || !(name === 'chats' || columns.some((c) => c.name === 'chat_id'))) continue;
    const rows = await db.all(`select ${column} from ${name}`);
    assert.ok(!rows.flat().includes(1), name);
    assert.ok(rows.flat().includes(2), `${name} keeps others`);
  }
  assert.equal((await db.select().from(schema.settings).where(eq(schema.settings.scope, 'chat:1')).all()).length, 0);
});

test('orders and bookings are listed, changed and the person is told', async () => {
  await receive('Hi');
  await db.insert(schema.requests).values({ ownerId: 1, chatId: 1, kind: 'order', title: 'Cake', answers: [['Q', 'A']], createdAt: 1 }).run();
  await db.insert(schema.bookings).values({ key: 'k', ownerId: 1, chatId: 1, service: 'Cut', startsAt: 1.9e9, endsAt: 1.91e9, status: 'booked' }).run();
  assert.equal((await call('requests', { kind: 'order' })).requests[0].person, 'Finn');
  await call('requests', { kind: 'order', id: 1, status: 'ready' });
  assert.match(sentTexts().at(-1), /Cake.*ready/);
  await refused(call('requests', { kind: 'order', id: 1, status: 'zzz' }), 'INVALID');
  await refused(call('requests', { kind: 'zzz' }), 'INVALID');
  assert.equal((await call('bookings')).bookings.length, 1);
  assert.equal((await call('bookings', { cancel: 1 })).bookings.length, 0);
  assert.match(sentTexts().at(-1), /Cut/);
});

test('saved answers are checked before they are stored', async () => {
  await call('notes', { action: 'save', name: 'Price', reply: { text: 'Ten' }, faq: true });
  const [note] = (await call('notes')).notes;
  assert.deepEqual([note.name, note.reply, note.faq], ['price', { text: 'Ten' }, true]);
  for (const bad of [{ name: 'a b', reply: { text: 'x' } }, { name: 'a', reply: {} }, { name: 'a', reply: { text: 'x', buttons: [[{ text: 'b', url: 'javascript:1' }]] } }]) {
    await refused(call('notes', { action: 'save', ...bad }), 'INVALID');
  }
  await call('notes', { action: 'delete', id: note.id });
  assert.equal((await call('notes')).notes.length, 0);
});

test('planned messages are listed and can be cancelled', async () => {
  await receive('Hi');
  await botChat('/schedule @finn 2h Hello');
  const chat = (await db.select().from(schema.chats).all())[0];
  if (!(await call('planned')).planned.length) await db.insert(schema.jobs).values({ ownerId: 1, chatId: chat.id, kind: 'send', runAt: 2e9, payload: { text: 'Hello' }, daily: false, status: 'pending' }).run();
  const [job] = (await call('planned')).planned;
  assert.deepEqual([job.text, job.person], ['Hello', 'Finn']);
  assert.deepEqual((await call('planned', { cancel: job.id })).planned, []);
});

// --- analytics ------------------------------------------------------------------------------------------
test('counts messages, people, answers, rules and how fast the owner replies', async () => {
  reset({ ...quiet, keywords: { rules: [{ id: 'price', match: 'contains', words: ['price'], reply: { text: 'Ten' }, cooldown: 0 }] } });
  await connect();
  await receive('price'); await receive('price'); await receive('Hi', gina);
  tick(600);
  await ownerSays('Here');
  await ownerSays('.calc 1+1');
  const stats = await call('stats', { days: 7 });
  assert.deepEqual([stats.messages, stats.people, stats.replies, stats.responseSeconds], [3, 2, 2, 600]);
  assert.deepEqual(stats.rules, [{ name: 'price', count: 2 }]);
  assert.equal(stats.byDay.length, 7);
  assert.equal(stats.byDay.at(-1).messages, 3);
  await botChat('/stats');
  assert.match(last().text, /3[\s\S]*10 min/);
});

test('days follow the timezone of the owner', async () => {
  await receive('Hi');
  tick(13 * 3600); // 01:00 on the next day in Kolkata, still the same day in UTC
  await receive('Hi');
  assert.deepEqual((await call('stats', { days: 7 })).byDay.slice(-2).map((d) => d.messages), [1, 1]);
});

test('questions the AI could not answer are kept for the owner and expire', async () => {
  reset({ ...quiet, ai: { enabled: true, replies: 'auto' } });
  await connect();
  await botChat('/key anthropic k');
  web['api.anthropic.com'] = { content: [{ type: 'text', text: 'NO_ANSWER' }], stop_reason: 'end_turn' };
  await receive('Do you ship to Mars?'); await runTasks();
  assert.deepEqual((await call('stats', { days: 7 })).unanswered.map((q) => [q.person, q.text]), [['Finn', 'Do you ship to Mars?']]);
  tick(31 * 86400); await cron();
  assert.equal((await call('stats', { days: 7 })).unanswered.length, 0);
});

test('analytics can be switched off', async () => {
  reset({ ...quiet, stats: { enabled: false } });
  await connect();
  await receive('Hi');
  assert.equal((await db.select().from(schema.stats).all()).length, 0);
});

// --- custom modes ------------------------------------------------------------------------------------------
test('a custom mode holds the changed settings and can be left and re-entered', async () => {
  await call('saveSetting', { name: 'welcome.text', value: 'Studio' });
  await call('saveSetting', { name: 'games.enabled', value: false });
  await call('saveSetting', { name: 'owner_name', value: 'Olive' });
  const { modes, current } = await call('modes', { action: 'create', name: 'Studio' });
  const mine = modes.find((m) => m.name === 'Studio');
  assert.equal(current, mine.id);
  const now = await loadSettings(1);
  assert.deepEqual(now.explain('welcome.text'), { value: 'Studio', source: 'mode' });
  assert.equal(now.explain('owner_name').source, 'owner');
  await call('modes', { action: 'apply', id: 'personal' });
  assert.deepEqual([(await loadSettings(1)).get('welcome.text'), (await loadSettings(1)).get('games.enabled')], [null, true]);
  await call('modes', { action: 'apply', id: mine.id });
  assert.equal((await loadSettings(1)).get('welcome.text'), 'Studio');
});

test('modes can be duplicated, renamed and deleted; built-in ones stay', async () => {
  let { modes } = await call('modes', { action: 'duplicate', id: 'business', name: 'Shop' });
  const { id } = modes.find((m) => m.name === 'Shop');
  assert.equal((await loadSettings(1, null, { mode: id })).get('orders.enabled'), true);
  ({ modes } = await call('modes', { action: 'rename', id, name: 'Bakery' }));
  assert.ok(modes.some((m) => m.id === id && m.name === 'Bakery'));
  await call('modes', { action: 'apply', id });
  const after = await call('modes', { action: 'delete', id });
  assert.deepEqual([after.modes.length, after.current], [3, 'business']);
  for (const action of ['rename', 'delete']) await refused(call('modes', { action, id: 'business', name: 'X' }), 'INVALID');
  await refused(call('modes', { action: 'create', name: '' }), 'INVALID');
  await refused(call('modes', { action: 'apply', id: 'my_99' }), 'INVALID');
});

test('a preview lists what changes and what stays', async () => {
  await call('saveSetting', { name: 'games.enabled', value: true });
  const { changes, kept } = await call('modes', { action: 'preview', id: 'business' });
  assert.ok(changes.some((c) => c.name === 'orders.enabled' && c.to === 'on'));
  assert.ok(kept.some((c) => c.name === 'games.enabled'));
});

test('custom modes work in the bot menus', async () => {
  await call('modes', { action: 'duplicate', id: 'business', name: 'Shop {x}' });
  await botChat('/mode');
  const shop = labels(last()).find((b) => b.text === 'Shop {x}');
  await press(shop.callback_data);
  const apply = calls.at(-1).params.reply_markup.inline_keyboard.flat()[0].callback_data;
  await press(apply);
  assert.equal((await loadSettings(1)).mode().name, 'Shop {x}');
  for (const command of ['/status', '/settings', '/mode', '/features', '/help']) { const n = notices().length; await botChat(command); assert.equal(notices().length, n + 1, command); }
  await press('menu:feature:welcome');
  assert.match(calls.at(-1).params.text, /customers/);
});

// --- import and export -----------------------------------------------------------------------------------------
test('a mode can be exported without personal data and imported again', async () => {
  await call('saveSetting', { name: 'welcome.text', value: 'Studio ☀' });
  await call('saveSetting', { name: 'owner_name', value: 'Olive Smith' });
  await call('saveSetting', { name: 'ai.knowledge', value: 'My home address' });
  await call('modes', { action: 'create', name: 'Studio' });
  await call('exportData', { what: 'mode' });
  const text = textOf(file());
  assert.equal(file().chat_id, 1);
  assert.doesNotMatch(text, /Olive Smith|home address/);
  reset(quiet); await connect();
  const preview = await call('importData', { text });
  assert.equal(preview.kind, 'mode');
  assert.equal((await call('modes')).modes.length, 3);
  await call('importData', { text, confirm: true });
  const { modes } = await call('modes');
  const { id } = modes.find((m) => m.name === 'Studio');
  assert.equal((await loadSettings(1, null, { mode: id })).get('welcome.text'), 'Studio ☀');
});

test('a backup restores settings and saved answers, and skips what is not valid', async () => {
  await call('saveSetting', { name: 'welcome.text', value: 'Hey' });
  await botChat('/save price Ten');
  await call('exportData', { what: 'backup' });
  const data = JSON.parse(textOf(file()));
  Object.assign(data.settings, { 'games.enabled': 'maybe', nope: 1, __proto__x: 1, 'log.chat': -100 });
  data.notes.push({ name: 'bad name', reply: { text: 'x' } });
  reset(quiet); await connect();
  const { skipped } = await call('importData', { text: JSON.stringify(data) });
  assert.equal(skipped.length, 5);
  await call('importData', { text: JSON.stringify(data), confirm: true });
  assert.equal((await loadSettings(1)).get('welcome.text'), 'Hey');
  assert.equal((await loadSettings(1)).get('log.chat'), null);
  assert.deepEqual((await call('notes')).notes.map((n) => n.name), ['price']);
});

test('imports that are not from TeleMate are refused', async () => {
  for (const text of ['', 'x', '[]', 'null', '{}', '{"app":"telemate"}', '{"app":"telemate","kind":"mode","version":1}', '{"app":"telemate","kind":"mode","version":99,"mode":{}}', JSON.stringify({ app: 'telemate', kind: 'mode', version: 1, mode: { name: 'x', base: 'constructor', values: {} } })]) {
    await refused(call('importData', { text, confirm: true }), 'INVALID');
  }
});

test('a file sent to the bot is imported after a confirmation', async () => {
  const backup = { app: 'telemate', kind: 'backup', version: 1, settings: { 'welcome.text': 'From ☀ file' }, notes: [] };
  responses.getFileContent = Uint8Array.from(Buffer.from(JSON.stringify(backup)));
  const { deliver } = await import('./support/helpers.js');
  const send = (from) => deliver('message', { message_id: 5, date: 1, from, chat: { id: from.id, type: 'private' }, document: { file_id: 'F', file_name: 'x.json', mime_type: 'application/json', file_size: 100 } });
  await send({ id: 2, is_bot: false, first_name: 'M' });
  assert.equal(calls.filter((c) => c.method === 'getFileContent').length, 0);
  await send(OWNER);
  assert.equal((await loadSettings(1)).get('welcome.text'), null);
  const yes = labels(last())[0].callback_data;
  await press(yes); await press(yes);
  assert.equal((await loadSettings(1)).get('welcome.text'), 'From ☀ file');
});

test('CSV quotes cells and disarms formulas', () => {
  assert.equal(csv([['a', 'b']]), '\uFEFFa,b\r\n');
  assert.equal(csv([['say "hi", ok', 'x\ny', null, 5, -5]]), '\uFEFF"say ""hi"", ok","x\ny",,5,-5\r\n');
  for (const bad of ['=1+1', '+1', '-1+2', '@SUM(A1)', '\t=1', '\r=1', ' =1']) assert.match(csv([[bad]]), /^\uFEFF"?'/, JSON.stringify(bad));
});

test('/export offers files, and people come as CSV', async () => {
  await receive('Hi', { chat: { id: FRIEND.id, type: 'private', first_name: '=HYPERLINK("x")' } });
  await botChat('/export');
  const people = labels(last()).find((b) => /People/.test(b.text));
  await press(people.callback_data);
  assert.match(textOf(file()), /'=HYPERLINK/);
  assert.equal(file().chat_id, 1);
  assert.equal(sent().length, 0);
});

test('an import from a newer version is refused even when its content looks valid', async () => {
  const text = JSON.stringify({ app: 'telemate', kind: 'backup', version: 2, settings: { 'welcome.text': 'x' }, notes: [] });
  await refused(call('importData', { text, confirm: true }), 'INVALID');
});

test('a file is imported once per confirmation, and huge files are not downloaded', async () => {
  const { deliver } = await import('./support/helpers.js');
  const send = (size) => deliver('message', { message_id: 5, date: 1, from: OWNER, chat: { id: 1, type: 'private' }, document: { file_id: 'F', file_name: 'x.json', file_size: size } });
  const reads = () => calls.filter((c) => c.method === 'getFileContent').length;
  responses.getFileContent = Uint8Array.from(Buffer.from(JSON.stringify({ app: 'telemate', kind: 'mode', version: 1, mode: { name: 'Studio', base: 'personal', values: {} } })));
  await send(5e6);
  assert.equal(reads(), 0);
  await send(100);
  const yes = labels(last())[0].callback_data;
  await press(yes); await press(yes);
  assert.equal(reads(), 2);
  assert.equal((await call('modes')).modes.length, 4);
});

test('a mode preview counts list entries instead of showing their code', async () => {
  const { changes } = await call('modes', { action: 'preview', id: 'business' });
  assert.equal(changes.find((c) => c.name === 'forms.list').to, '1 entry');
});

test('the Mini App can edit every list setting', () => {
  const source = readFileSync('app/src/components/list-specs.ts', 'utf8');
  for (const [name, { type }] of Object.entries(definitions)) if (type === 'list') assert.ok(source.includes(`'${name}': `), name);
});
