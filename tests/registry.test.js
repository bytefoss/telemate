import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { features } from '../tgcloud/lib/features/index.js';
import { commands } from '../tgcloud/lib/commands/index.js';
import { definitions, groups } from '../tgcloud/lib/settings/definitions.js';
import { en } from '../tgcloud/lib/locales/en.js';
import { configProblems, loadSettings, setSetting } from '../tgcloud/lib/settings/index.js';
import { parseUntil } from '../tgcloud/lib/core/time.js';
import { T0, botChat, connect, notices, ownerSays, press, receive, reset, sent, setConfig, tick } from './support/helpers.js';

const rule = { match: 'contains', words: ['price'], reply: { text: 'Ten' }, cooldown: 0 };
beforeEach(() => reset());

test('every feature, setting, choice, group and command has its texts', () => {
  for (const { id } of features) for (const part of ['name', 'about']) assert.ok(en[`feature.${id}.${part}`], `${id}.${part}`);
  for (const [name, { type, options = [] }] of Object.entries(definitions)) {
    const common = name.split('.').pop();
    assert.ok(en[`setting.${name}`] ?? en[`setting.*.${common}`], `setting ${name}`);
    if (type === 'choice') for (const option of options) assert.ok(en[`choice.${option}`], `choice ${option}`);
  }
  for (const group of Object.keys(groups)) assert.ok(en[`group.${group}`], group);
  for (const { name } of commands) assert.ok(en[`command.${name}`], name);
});

test('every setting can be reached from a menu', () => {
  const shown = new Set([...Object.values(groups).flat(), ...features.flatMap((f) => f.settingNames)]);
  assert.deepEqual(Object.keys(definitions).filter((name) => !shown.has(name)), []);
});

test('every built-in default and mode preset passes its own check', () => {
  for (const [name, { default: value, modes = {}, check }] of Object.entries(definitions)) {
    for (const v of [value, ...Object.values(modes)]) assert.equal(check(v), null, name);
  }
});

test('commands listed by features exist', () => {
  const names = commands.map((c) => c.name);
  for (const name of features.flatMap((f) => f.commands ?? [])) assert.ok(names.includes(name), name);
});

test('menu buttons fit the 64-byte limit', () => {
  for (const name of Object.keys(definitions)) assert.ok(`menu:pick:${name}:99`.length <= 64, name);
});

// --- schedule and audience ---
test('a feature runs only inside its schedule', async () => {
  reset({ welcome: { enabled: false }, keywords: { rules: [rule], schedule: { from: '09:00', to: '12:30' } } });
  await connect();
  await receive('price');
  tick(3600);
  await receive('price');
  assert.equal(sent().length, 1);
});

test('audience limits a feature to strangers or known people', async () => {
  for (const [audience, expected] of [['strangers', [1, 0]], ['known', [0, 1]], ['everyone', [1, 1]]]) {
    reset({ welcome: { enabled: false }, auto_reply: { known: true }, keywords: { rules: [rule], audience } });
    await connect();
    await receive('price');
    const before = sent().length;
    await press('chat:1:known');
    await receive('price');
    assert.deepEqual([before, sent().length - before], expected, audience);
  }
});

test('a feature that is off can be switched on for chosen chats only', async () => {
  reset({ welcome: { enabled: false }, keywords: { rules: [rule], enabled: false } });
  await connect();
  await receive('price');
  assert.equal(sent().length, 0);
  await setSetting({ chatId: 1 }, 'keywords.enabled', true);
  await receive('price');
  await receive('price', { chat: { id: 51, type: 'private', first_name: 'X' }, from: { id: 51, first_name: 'X' } });
  assert.equal(sent().length, 1);
});

// --- modes ---
test('modes preset the features as documented', async () => {
  const names = ['away.enabled', 'welcome.enabled', 'welcome.audience', 'keywords.enabled', 'messaging.enabled', 'auto_reply.known'];
  const expected = {
    personal: [true, true, 'strangers', true, true, false],
    creator: [true, true, 'everyone', true, true, false],
    business: [true, true, 'everyone', true, true, true],
  };
  for (const [mode, values] of Object.entries(expected)) {
    setConfig({ ownerIds: [1], mode });
    const settings = await loadSettings(1);
    assert.deepEqual(names.map((n) => settings.get(n)), values, mode);
  }
});

test('the shipped example config leaves mode presets free to change', async () => {
  const { config: example } = await import('../config.example.js');
  setConfig({ ...example, ownerIds: [1] });
  await setSetting({ ownerId: 1 }, 'mode', 'business');
  const settings = await loadSettings(1);
  for (const [name, { modes }] of Object.entries(definitions)) {
    if (modes && 'business' in modes) assert.equal(settings.get(name), modes.business, name);
  }
});

test('aliases and custom commands are checked', () => {
  const problems = (commandsConfig) => { setConfig({ ownerIds: [1], commands: commandsConfig }); return configProblems().length; };
  const reply = { text: 'x' };
  assert.equal(problems({ aliases: { brb: 'afk' }, custom: [{ name: 'price', reply }] }), 0);
  assert.equal(problems({ aliases: { brb: 'nothing' } }), 1);
  assert.equal(problems({ aliases: { pause: 'afk' } }), 1);
  assert.equal(problems({ custom: [{ name: 'afk', reply }] }), 1);
  assert.equal(problems({ custom: [{ name: 'two words', reply }] }), 1);
  assert.equal(problems({ custom: [{ name: 'a', reply }, { name: 'a', reply }] }), 1);
  assert.equal(problems({ custom: [{ name: 'a', reply: {} }] }), 1);
});

// --- away time parsing: T0 is 12:00 in Kolkata ---
test('the end of an away period can come first or last, as a duration or a clock time', () => {
  const at = (args) => parseUntil(args, T0, 'Asia/Kolkata');
  assert.deepEqual(at(''), { reason: '', until: null });
  assert.deepEqual(at('in a meeting'), { reason: 'in a meeting', until: null });
  assert.deepEqual(at('2h meeting'), { reason: 'meeting', until: T0 + 7200 });
  assert.deepEqual(at('meeting 2h'), { reason: 'meeting', until: T0 + 7200 });
  assert.deepEqual(at('lunch for 30m'), { reason: 'lunch', until: T0 + 1800 });
  assert.deepEqual(at('driving until 13:30'), { reason: 'driving', until: T0 + 5400 });
  assert.deepEqual(at('sleeping till 07:00'), { reason: 'sleeping', until: T0 + 19 * 3600 });
  assert.deepEqual(at('12:00'), { reason: '', until: T0 + 86400 });
  assert.deepEqual(at('room 25:00'), { reason: 'room 25:00', until: null });
});

test('help fits in one message with every feature on, in both places', async () => {
  const { availableCommands } = await import('../tgcloud/lib/commands/index.js');
  reset({ translate: { enabled: true }, history: { enabled: true }, ai: { enabled: true }, ai_tools: { enabled: true } });
  await connect();
  const keys = ['omdb', 'anthropic', 'openai', 'elevenlabs', 'photoroom'];
  for (const key of keys) await botChat(`/key ${key} x`);
  for (const ask of [() => botChat('/help'), () => ownerSays('.help')]) {
    await ask();
    const { text } = notices().at(-1);
    assert.ok(text.length < 4096, String(text.length));
    assert.match(text, /history[\s\S]*\n\n/);
  }
  assert.ok(availableCommands(await loadSettings(1), 'bot', keys).length <= 100);
});

test('every text used in the code exists', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  for (const file of readdirSync('tgcloud/lib', { recursive: true }).filter((f) => f.endsWith('.js'))) {
    const code = readFileSync(`tgcloud/lib/${file}`, 'utf8');
    for (const [, key] of code.matchAll(/\bt\('([\w.]+)'/g)) assert.ok(en[key], `${key} in ${file}`);
  }
});
