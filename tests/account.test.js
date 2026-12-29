import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { InputFile, calls, db, failures, kv, responses, web } from 'sdk';
import * as schema from '../tgcloud/schema.js';
import { definitions } from '../tgcloud/lib/settings/definitions.js';
import { loadSettings, setSetting } from '../tgcloud/lib/settings/index.js';
import { OWNER, botChat, clock, connect, cron, deliver, notices, ownerSays, press, receive, reset, runTasks, sent, tick } from './support/helpers.js';

const ALL = Object.fromEntries(['can_reply', 'can_read_messages', 'can_edit_name', 'can_edit_bio', 'can_edit_username', 'can_edit_profile_photo', 'can_change_gift_settings',
  'can_view_gifts_and_stars', 'can_convert_gifts_to_stars', 'can_transfer_and_upgrade_gifts', 'can_transfer_stars', 'can_manage_stories'].map((right) => [right, true]));
const base = { welcome: { enabled: false }, summary: { enabled: false }, account: { enabled: true } };
const did = (method) => calls.filter((c) => c.method === method).map((c) => c.params);
const last = () => calls.filter((c) => ['sendMessage', 'editMessageText'].includes(c.method)).at(-1).params;
const buttons = () => last().reply_markup?.inline_keyboard.flat() ?? [];
const tap = (label) => press(buttons().find((b) => label.test(b.text)).callback_data);
const reply = (text, extra, from = OWNER) => deliver('message', { message_id: 70, date: clock(), from: OWNER, chat: { id: 1, type: 'private' }, text, reply_to_message: { message_id: 60, from, ...extra } });
const start = async (values = {}, rights = ALL) => { reset({ ...base, ...values }); await connect({ rights }); };
beforeEach(() => start());

// --- account tools --------------------------------------------------------------------
test('account commands do nothing until the owner switches them on', async () => {
  await start({ account: { enabled: false } });
  await receive('Hi');
  await ownerSays('.read'); await botChat('/setname Eve'); await botChat('/stars 5');
  for (const method of ['readBusinessMessage', 'setBusinessAccountName', 'getBusinessAccountStarBalance']) assert.equal(did(method).length, 0);
});

test('.read marks the latest message of the person as read', async () => {
  await receive('Hi', { message_id: 501 }); await receive('You there?', { message_id: 502 });
  await ownerSays('.read', { message_id: 503 });
  assert.deepEqual(did('readBusinessMessage'), [{ business_connection_id: 'conn-A', chat_id: 50, message_id: 502 }]);
  assert.equal(sent().length, 0);
});

test('name and bio are changed at once, with the right', async () => {
  await botChat('/setname Olive | Stone'); await botChat('/setbio Tea');
  assert.deepEqual(did('setBusinessAccountName'), [{ business_connection_id: 'conn-A', first_name: 'Olive', last_name: 'Stone' }]);
  assert.deepEqual(did('setBusinessAccountBio'), [{ business_connection_id: 'conn-A', bio: 'Tea' }]);
  await botChat(`/setbio ${'x'.repeat(141)}`);
  assert.equal(did('setBusinessAccountBio').length, 1);
  await start({}, { can_reply: true });
  await botChat('/setname Eve');
  assert.equal(did('setBusinessAccountName').length, 0);
  assert.match(last().text, /change your name/);
});

test('a photo is only taken from the owner, and its removal is confirmed', async () => {
  responses.getFileContent = Uint8Array.of(1, 2);
  const photo = [{ file_id: 'small' }, { file_id: 'big' }];
  await reply('/setphoto', { photo }, { id: 50 }); await reply('/setphoto', { photo, forward_origin: { type: 'user' } }); await runTasks();
  assert.equal(did('setBusinessAccountProfilePhoto').length, 0);
  await reply('/setphoto', { photo }); await runTasks();
  const [{ photo: set }] = did('setBusinessAccountProfilePhoto');
  assert.ok(set.type === 'static' && set.photo instanceof InputFile);
  await botChat('/delphoto');
  assert.equal(did('removeBusinessAccountProfilePhoto').length, 0);
  await tap(/Remove/);
  assert.equal(did('removeBusinessAccountProfilePhoto').length, 1);
});

test('a confirmation works once, only for the owner, only for the latest question and only for a while', async () => {
  await botChat('/setusername olive');
  const yes = buttons()[0].callback_data;
  assert.match(last().text, /@olive/);
  await press(yes, { id: 50, is_bot: false });
  assert.equal(did('setBusinessAccountUsername').length, 0);
  await press(yes); await press(yes);
  assert.deepEqual(did('setBusinessAccountUsername'), [{ business_connection_id: 'conn-A', username: 'olive' }]);
  await botChat('/setusername first'); const old = buttons()[0].callback_data;
  tick(1);
  await botChat('/setusername second');
  const [second, no] = buttons().map((b) => b.callback_data);
  await press(old);
  assert.equal(did('setBusinessAccountUsername').length, 1);
  await press(no);
  await press(second);
  assert.equal(did('setBusinessAccountUsername').length, 1);
  await botChat('/setusername third'); const late = buttons()[0].callback_data;
  tick(601); await press(late);
  assert.equal(did('setBusinessAccountUsername').length, 1);
});

test('stars show the balance and move only after a confirmation that names the amount', async () => {
  responses.getBusinessAccountStarBalance = { amount: 120 };
  await botChat('/stars');
  assert.match(last().text, /120/);
  for (const bad of ['121', '0', '-5', '1.5', 'all']) {
    await botChat(`/stars ${bad}`);
    assert.equal(buttons().length, 0, bad);
  }
  await botChat('/stars 100');
  assert.match(last().text, /100/);
  await tap(/100/);
  assert.deepEqual(did('transferBusinessAccountStars'), [{ business_connection_id: 'conn-A', star_count: 100 }]);
});

const GIFTS = { total_count: 2, gifts: [
  { type: 'regular', owned_gift_id: 'g1', gift: { star_count: 50, upgrade_star_count: 25, sticker: { emoji: '🎁' } }, convert_star_count: 42, can_be_upgraded: true },
  { type: 'unique', owned_gift_id: 'g2', gift: { base_name: 'Plush Pepe', number: 7 }, can_be_transferred: true, transfer_star_count: 15 },
] };
test('gifts can be converted, upgraded and given away, each after its exact cost', async () => {
  responses.getBusinessAccountGifts = GIFTS;
  await receive('Hi');
  await botChat('/gifts'); await tap(/🎁/); await tap(/42/);
  assert.match(last().text, /42/);
  await tap(/Convert/);
  assert.deepEqual(did('convertGiftToStars'), [{ business_connection_id: 'conn-A', owned_gift_id: 'g1' }]);
  await botChat('/gifts'); await tap(/🎁/); await tap(/25/); await tap(/25/);
  assert.deepEqual(did('upgradeGift'), [{ business_connection_id: 'conn-A', owned_gift_id: 'g1', star_count: 25 }]);
  await botChat('/gifts'); await tap(/Pepe/); await tap(/Give/); await tap(/Finn/);
  assert.match(last().text, /Plush Pepe #7[\s\S]*Finn[\s\S]*15/);
  assert.equal(did('transferGift').length, 0);
  await tap(/Give/);
  assert.deepEqual(did('transferGift'), [{ business_connection_id: 'conn-A', owned_gift_id: 'g2', new_owner_chat_id: 50, star_count: 15 }]);
});

test('paid gift actions need the right to spend stars', async () => {
  responses.getBusinessAccountGifts = GIFTS;
  await start({}, { ...ALL, can_transfer_stars: undefined }); responses.getBusinessAccountGifts = GIFTS;
  await botChat('/gifts'); await tap(/🎁/); await tap(/25/);
  assert.match(last().text, /Stars/);
  assert.equal(buttons().some((b) => /:yes:/.test(b.callback_data)), false);
});

test('gift settings are saved as shown', async () => {
  responses.getChat = { id: 1, accepted_gift_types: { unlimited_gifts: true, limited_gifts: true, unique_gifts: false, premium_subscription: true, gifts_from_channels: false } };
  responses.getBusinessAccountGifts = { total_count: 0, gifts: [] };
  await botChat('/gifts'); await tap(/settings/i); await tap(/Unique/); await tap(/Save/);
  assert.deepEqual(did('setBusinessAccountGiftSettings'), [{ business_connection_id: 'conn-A', show_gift_button: true,
    accepted_gift_types: { unlimited_gifts: true, limited_gifts: true, unique_gifts: true, premium_subscription: true, gifts_from_channels: false } }]);
});

test('a story is posted after a confirmation, then can be edited and deleted', async () => {
  responses.getFileContent = Uint8Array.of(1); responses.postStory = { id: 9 };
  await reply('/story 6h Hello', { photo: [{ file_id: 'p', width: 720, height: 1280 }] });
  assert.match(last().text, /1080/);
  const file = { document: { file_id: 'p', mime_type: 'image/jpeg', file_size: 5 } };
  await reply('/story 5h Hello', file);
  assert.equal(buttons().length, 0);
  await reply('/story 6h Hello', file);
  assert.equal(did('postStory').length, 0);
  await tap(/Post/);
  const [story] = did('postStory');
  assert.deepEqual([story.active_period, story.caption, story.content.type, story.content.photo instanceof InputFile], [21600, 'Hello', 'photo', true]);
  await reply('/editstory 9 Bye', file); await tap(/Change/);
  assert.deepEqual([did('editStory')[0].story_id, did('editStory')[0].caption], [9, 'Bye']);
  await botChat('/stories'); await tap(/9/); await tap(/Delete/);
  assert.deepEqual(did('deleteStory'), [{ business_connection_id: 'conn-A', story_id: 9 }]);
});

test("Telegram's refusal is shown and nothing is reported as done", async () => {
  await botChat('/setusername taken');
  failures.setBusinessAccountUsername = { code: 400, description: 'Bad Request: USERNAME_OCCUPIED' };
  await tap(/Change/);
  assert.match(last().text, /USERNAME_OCCUPIED/);
});

test('rules, saved answers and other people never reach an account tool', async () => {
  await start({ keywords: { rules: [{ match: 'contains', words: ['hi'], reply: { text: '/stars 5' }, cooldown: 0 }] } });
  await receive('hi'); await receive('.setname Eve'); await receive('/stars 5');
  assert.equal(calls.filter((c) => /BusinessAccount|Gift|Story/.test(c.method)).length, 0);
});

// --- automatic profile -------------------------------------------------------------------
const profile = (more) => ({ profile: { enabled: true, ...more } });
const me = (more = {}) => { responses.getChat = { id: 1, first_name: 'Olive', last_name: 'Stone', bio: 'Tea', ...more }; };
test('the profile follows its template, at most every 15 minutes and only when it changes', async () => {
  await start(profile({ name: '{name} | {time}', bio: '{status}', every_minutes: 15 })); me();
  await cron(); await cron();
  assert.deepEqual(did('setBusinessAccountName'), [{ business_connection_id: 'conn-A', first_name: 'Olive | 12:00', last_name: 'Stone' }]);
  assert.deepEqual(did('setBusinessAccountBio').map((p) => p.bio), ['available']);
  me({ first_name: 'Olive | 12:00', bio: 'available' });
  tick(14 * 60); await cron();
  assert.equal(did('setBusinessAccountName').length, 1);
  tick(60); await cron();
  assert.equal(did('setBusinessAccountName')[1].first_name, 'Olive | 12:15');
  assert.equal(did('setBusinessAccountBio').length, 1);
  assert.notEqual(definitions['profile.every_minutes'].check(14), null);
});

test('.revert brings the originals back, switches it off, and keeps what the owner changed by hand', async () => {
  await start(profile({ name: '{name} | {time}', bio: 'Busy' })); me();
  await cron();
  me({ first_name: 'Olive | 12:00', bio: 'My own new bio' });
  await botChat('/revert');
  assert.deepEqual(did('setBusinessAccountName').at(-1), { business_connection_id: 'conn-A', first_name: 'Olive', last_name: 'Stone' });
  assert.equal(did('setBusinessAccountBio').length, 1);
  assert.equal((await loadSettings(1)).get('profile.enabled'), false);
  tick(7200); await cron();
  assert.equal(did('setBusinessAccountName').length, 2);
});

test('a name the owner changes by hand becomes the new original', async () => {
  await start(profile({ name: '{name} | {time}' })); me();
  await cron();
  me({ first_name: 'Liv' }); tick(3600); await cron();
  assert.equal(did('setBusinessAccountName').at(-1).first_name, 'Liv | 13:00');
});

test('a rate limit makes the profile wait, and a missing right is reported once', async () => {
  await start(profile({ bio: '{time}' })); me();
  failures.setBusinessAccountBio = { code: 429, parameters: { retry_after: 9000 } };
  await cron();
  tick(3600); await cron(); tick(3600); await cron();
  assert.equal(did('setBusinessAccountBio').length, 1);
  tick(5401 + 3600); await cron();
  assert.equal(did('setBusinessAccountBio').length, 2);
  await start(profile({ bio: '{time}' }), { can_reply: true }); me();
  await cron(); tick(3600); await cron();
  assert.equal(notices().filter((n) => /bio/.test(n.text)).length, 1);
});

test('rotating texts, status and the song playing now', async () => {
  await start(profile({ bio: '{next} | {song}', list: ['One', 'Two'], lastfm_user: 'olive' })); me();
  await botChat('/key lastfm k');
  web['ws.audioscrobbler.com'] = { recenttracks: { track: [{ name: 'Song', artist: { '#text': 'Band' }, '@attr': { nowplaying: 'true' } }] } };
  await cron();
  assert.equal(did('setBusinessAccountBio').at(-1).bio, 'One | Band - Song (last.fm)');
  web['ws.audioscrobbler.com'] = new Error('down'); tick(3600); await cron();
  assert.equal(did('setBusinessAccountBio').at(-1).bio, 'Two');
});

test('photos rotate; the one shown before is removed only when TeleMate set it', async () => {
  await start(profile({ photos: ['a', 'b'] })); responses.getFileContent = Uint8Array.of(1);
  me({ photo: { big_file_unique_id: 'mine' } });
  let current = 'mine';
  responses.setBusinessAccountProfilePhoto = () => { current += '+'; return true; };
  responses.getChat = () => ({ id: 1, first_name: 'Olive', photo: { big_file_unique_id: current } });
  await cron();
  assert.equal(did('removeBusinessAccountProfilePhoto').length, 0);
  tick(3600); await cron();
  assert.deepEqual([did('removeBusinessAccountProfilePhoto').length, did('getFileContent').length || did('setBusinessAccountProfilePhoto').length], [1, 2]);
  current = 'chosen by hand'; tick(3600); await cron();
  assert.equal(did('removeBusinessAccountProfilePhoto').length, 1);
});

// --- privacy --------------------------------------------------------------------------------
test('/privacy says what is stored, forgets one person, or everything, after a confirmation', async () => {
  await receive('Hi', { chat: { id: 50, type: 'private', first_name: 'Finn', username: 'finn' } }); await receive('Hi', { from: { id: 51, is_bot: false, first_name: 'Gina' }, chat: { id: 51, type: 'private', first_name: 'Gina' } });
  await botChat('/save price Ten'); await botChat('/key omdb secret'); await setSetting({ ownerId: 1 }, 'welcome.text', 'x');
  await botChat('/privacy');
  assert.match(last().text, /2/);
  await botChat('/privacy @finn');
  const count = async (table) => (await db.select().from(table).all()).length;
  assert.equal(await count(schema.chats), 2);
  assert.match(last().text, /Finn/);
  await tap(/Delete/);
  assert.equal(await count(schema.chats), 1);
  await botChat('/privacy delete everything'); await tap(/Delete/);
  for (const name of ['chats', 'notes', 'secrets', 'settings', 'stats', 'messages', 'jobs']) assert.equal(await count(schema[name]), 0, name);
  assert.equal(await kv.get('profile:1'), null);
  assert.equal(await count(schema.connections), 1);
});

// --- cases where a mistake would cost something ---------------------------------------------
test('a question does nothing once account tools are off', async () => {
  await botChat('/setusername olive');
  const yes = buttons()[0].callback_data;
  await setSetting({ ownerId: 1 }, 'account.enabled', false);
  await press(yes);
  assert.equal(did('setBusinessAccountUsername').length, 0);
});

test('after a server error the owner is told that it may have happened', async () => {
  responses.getBusinessAccountStarBalance = { amount: 120 };
  await botChat('/stars 100');
  failures.transferBusinessAccountStars = { code: 502, description: 'Bad Gateway' };
  await tap(/100/);
  assert.match(last().text, /may or may not/);
});

test('an upgrade that is already paid for costs nothing', async () => {
  responses.getBusinessAccountGifts = { total_count: 1, gifts: [{ ...GIFTS.gifts[0], prepaid_upgrade_star_count: 25 }] };
  await start({}, { ...ALL, can_transfer_stars: undefined });
  responses.getBusinessAccountGifts = { total_count: 1, gifts: [{ ...GIFTS.gifts[0], prepaid_upgrade_star_count: 25 }] };
  await botChat('/gifts'); await tap(/🎁/); await tap(/free/); await tap(/free/);
  assert.equal(did('upgradeGift')[0].star_count, 0);
});

test("one owner cannot delete or use another owner's people", async () => {
  reset({ ...base, ownerIds: [1, 2] });
  await connect({ rights: ALL });
  await receive('Hi');
  await connect({ id: 'conn-B', user: { id: 2, is_bot: false, first_name: 'Ben' }, rights: ALL });
  await receive('Hi', { business_connection_id: 'conn-B' });
  for (const id of [1, 2]) await setSetting({ chatId: id }, 'welcome.text', 'x');
  for (const id of [1, 2]) await kv.set(`suggestion:${id}`, { text: 'x', messageId: 1 });
  responses.getBusinessAccountGifts = GIFTS;
  await botChat('/gifts'); await tap(/Pepe/); await tap(/Give/);
  await press(buttons()[0].callback_data.replace(/\d+$/, '2')); // the other owner's person
  assert.equal(await kv.get('ask:1'), null);
  await botChat('/privacy delete everything'); await tap(/Delete/);
  assert.deepEqual((await db.select().from(schema.chats).all()).map((chat) => chat.id), [2]);
  assert.deepEqual((await db.select().from(schema.settings).all()).map((row) => row.scope), ['chat:2']);
  assert.equal((await db.select().from(schema.messages).all()).length, 1);
  assert.deepEqual([await kv.get('suggestion:1'), (await kv.get('suggestion:2')).text], [null, 'x']);
});

test('deleting everything first brings the original name back', async () => {
  await start(profile({ name: '{name} | {time}' })); me();
  await cron();
  me({ first_name: 'Olive | 12:00' });
  await botChat('/privacy delete everything'); await tap(/Delete/);
  assert.equal(did('setBusinessAccountName').at(-1).first_name, 'Olive');
});

test("the owner's own photo is never taken for one TeleMate set", async () => {
  await start(profile({ photos: ['a', 'b'] })); responses.getFileContent = Uint8Array.of(1);
  let current = 'mine';
  responses.getChat = () => ({ id: 1, first_name: 'Olive', photo: { big_file_unique_id: current } });
  responses.setBusinessAccountProfilePhoto = () => { current = 'ours'; return true; };
  await cron();
  // The next answer is out of date and still shows the photo below ours.
  responses.setBusinessAccountProfilePhoto = () => { current = 'mine'; return true; };
  tick(3600); await cron();
  tick(3600); await cron();
  assert.equal(did('removeBusinessAccountProfilePhoto').length, 1);
});

test('photo IDs stay out of a backup and cannot be imported', async () => {
  const { readImport, sendExport } = await import('../tgcloud/lib/core/transfer.js');
  await setSetting({ ownerId: 1 }, 'profile.photos', ['secret-file']);
  await sendExport(1, 'backup');
  assert.doesNotMatch(new TextDecoder().decode(did('sendDocument')[0].document.bytes), /secret-file/);
  const file = JSON.stringify({ app: 'telemate', kind: 'backup', version: 1, settings: { 'profile.photos': ['x'], 'games.enabled': true }, notes: [] });
  assert.deepEqual(Object.keys(readImport(file).values), ['games.enabled']);
});
