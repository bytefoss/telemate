import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { configProblems, loadSettings, resetSetting, setSetting } from '../tgcloud/lib/settings/index.js';
import { OWNER, reset, setConfig } from './support/helpers.js';

const chat = { id: 7 };
const read = async (name, forChat) => (await loadSettings(OWNER.id, forChat)).explain(name);

beforeEach(() => reset());

test('each layer beats the one below it and reports where the value came from', async () => {
  const name = 'welcome.audience';
  assert.deepEqual(await read(name, chat), { value: 'strangers', source: 'default' });
  setConfig({ ownerIds: [1], mode: 'business' });
  assert.deepEqual(await read(name, chat), { value: 'new_chats', source: 'mode' });
  setConfig({ ownerIds: [1], mode: 'business', welcome: { audience: 'strangers' } });
  assert.deepEqual(await read(name, chat), { value: 'strangers', source: 'config' });
  await setSetting({ ownerId: 1 }, name, 'new_chats');
  assert.deepEqual(await read(name, chat), { value: 'new_chats', source: 'owner' });
  await setSetting({ chatId: 7 }, name, 'strangers');
  assert.deepEqual(await read(name, chat), { value: 'strangers', source: 'chat' });
  assert.deepEqual(await read(name), { value: 'new_chats', source: 'owner' });
});

test('false and 0 are real values, not gaps', async () => {
  setConfig({ ownerIds: [1], away: { enabled: false }, owner_pause: { minutes: 0 } });
  assert.deepEqual(await read('away.enabled'), { value: false, source: 'config' });
  assert.deepEqual(await read('owner_pause.minutes'), { value: 0, source: 'config' });
});

test('reset returns to the layer below', async () => {
  await setSetting({ ownerId: 1 }, 'owner_pause.minutes', 5);
  await resetSetting({ ownerId: 1 }, 'owner_pause.minutes');
  assert.equal((await read('owner_pause.minutes')).source, 'default');
});

test('switching modes keeps what the owner changed', async () => {
  await setSetting({ ownerId: 1 }, 'welcome.audience', 'strangers');
  await setSetting({ ownerId: 1 }, 'mode', 'business');
  assert.equal((await read('welcome.audience')).value, 'strangers');
  assert.deepEqual(await read('auto_reply.known'), { value: true, source: 'mode' });
});

test('one owner cannot see the settings of another', async () => {
  await setSetting({ ownerId: 2 }, 'owner_pause.minutes', 5);
  assert.equal((await read('owner_pause.minutes')).source, 'default');
});

test('bad values and unknown names are refused when saving', async () => {
  await assert.rejects(setSetting({ ownerId: 1 }, 'owner_pause.minutes', 'soon'), /owner_pause\.minutes/);
  await assert.rejects(setSetting({ ownerId: 1 }, 'constructor', 1), /Unknown setting/);
});

test('bad config values fall back safely and are explained', async () => {
  setConfig({
    ownerIds: ['1'], timezone: 'Mars/Base', awya: {}, mode: 'boss',
    welcome: { enabled: 'yes', txet: 'x' },
    keywords: { rules: [{ match: 'regex', words: ['(a+)+'], reply: { text: 'x' } }] },
  });
  assert.deepEqual(await read('timezone'), { value: 'Asia/Kolkata', source: 'default' });
  assert.equal((await read('mode')).value, 'personal');
  const problems = configProblems().join('\n');
  for (const name of ['ownerIds', 'timezone', 'awya', 'mode', 'welcome.enabled', 'welcome.txet', 'keywords.rules']) {
    assert.match(problems, new RegExp(name.replace('.', '\\.')));
  }
});

test('a valid config has no problems', () => {
  setConfig({
    ownerIds: [1], mode: 'creator',
    keywords: { rules: [
      { id: 'price', match: 'contains', words: ['price'], reply: { text: 'x', buttons: [[{ text: 'Shop', url: 'https://example.com' }]] }, cooldown: 10, priority: 2, hours: { from: '09:00', to: '18:00' } },
      { match: 'exact', words: ['menu'], reply: { media: { type: 'photo', file: 'AgAC' } } },
    ] },
  });
  assert.deepEqual(configProblems(), []);
});

test('broken rules are refused one by one', () => {
  const ok = { match: 'exact', words: ['a'], reply: { text: 'x' } };
  const broken = [
    { ...ok, match: 'fuzzy' }, { ...ok, words: [] }, { ...ok, words: [' '] }, { ...ok, reply: {} }, { ...ok, reply: { text: 'x'.repeat(4001) } },
    { ...ok, reply: { text: 'x', buttons: [[{ text: 'b', url: 'javascript:alert(1)' }]] } },
    { ...ok, reply: { media: { type: 'exe', file: 'x' } } }, { ...ok, hours: { from: '9', to: '25:00' } },
    { ...ok, cooldown: -1 }, { ...ok, id: 'has space' }, null,
  ];
  for (const rule of broken) {
    setConfig({ ownerIds: [1], keywords: { rules: [rule] } });
    assert.equal(configProblems().length, 1, JSON.stringify(rule)?.slice(0, 80));
  }
});

test('the example config is valid as shipped', async () => {
  const example = await import('../config.example.js');
  setConfig(example.config);
  assert.deepEqual(configProblems(), []);
});
