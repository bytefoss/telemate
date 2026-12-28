import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { calls, db, failures, queued } from 'sdk';
import { bookings, chats, jobs, requests } from '../tgcloud/schema.js';
import { definitions } from '../tgcloud/lib/settings/definitions.js';
import { loadSettings } from '../tgcloud/lib/settings/index.js';
import { FRIEND, OWNER, T0, botChat, connect, cron, deliver, notices, ownerSays, press, receive, reset, sent, sentTexts, setConfig, tick } from './support/helpers.js';

const HOUR = 3600;
const LEAD = { id: 'lead', title: 'Quote', words: ['quote'], thanks: 'Got it', fields: [
  { name: 'name', question: 'Name?', type: 'text' },
  { name: 'email', question: 'Email?', type: 'email', optional: true },
  { name: 'size', question: 'Size?', type: 'choice', options: ['Small', 'Large'] },
] };
const ITEMS = [{ name: 'Cake', price: '₹500', description: 'Chocolate' }, { name: 'Bread', price: '₹50' }];
const SERVICES = [{ name: 'Haircut', minutes: 60 }, { name: 'Trim', minutes: 30 }];
const base = {
  mode: 'business', welcome: { enabled: false }, hours: { enabled: false, week: 'mon-fri 09:00-17:00' },
  forms: { list: [LEAD] }, orders: { items: ITEMS }, bookings: { enabled: true, services: SERVICES },
};
const setup = async (more = {}) => { reset({ ...base, ...more }); await connect(); };
beforeEach(() => setup());

const other = { id: 51, is_bot: false, first_name: 'Gina', username: 'gina' };
const fromOther = { from: other, chat: { id: 51, type: 'private', first_name: 'Gina', username: 'gina' } };
const tap = (data, from = FRIEND) => deliver('callback_query', { id: 'cb', from, data, message: { message_id: 9, chat: { id: from.id, type: 'private' } } });
const shown = () => calls.filter((c) => c.params?.business_connection_id && /^(send|edit)/.test(c.method)).at(-1).params;
const buttons = () => (shown().reply_markup?.inline_keyboard ?? []).flat();
const find = (label) => buttons().find((b) => b.text.includes(label))?.callback_data;
const tapOn = (label, from) => { assert.ok(find(label), `${label} in ${JSON.stringify(buttons())}`); return tap(find(label), from); };
const all = (table) => db.select().from(table).all();
const person = async () => (await all(chats))[0];

// --- forms ----------------------------------------------------------------------
test('a form asks step by step, checks answers, confirms and reaches the owner', async () => {
  await receive('Quote');
  assert.equal(shown().text, 'Name?');
  await receive('Finn');
  assert.match(shown().text, /^Email\?/);
  await receive('not an email');
  assert.match(shown().text, /email/i);
  await receive('finn@example.com');
  await tapOn('Large');
  assert.match(shown().text, /Finn[\s\S]*finn@example.com[\s\S]*Large/);
  assert.equal((await all(requests)).length, 0);
  await tapOn('Send');
  assert.equal(shown().text, 'Got it');
  const [row] = await all(requests);
  assert.deepEqual([row.kind, row.title, row.answers.map(([, a]) => a)], ['form', 'Quote', ['Finn', 'finn@example.com', 'Large']]);
  assert.match(notices().at(-1).text, /Quote[\s\S]*Finn[\s\S]*Large/);
  assert.equal((await person()).flow, null);
});

test('optional fields can be skipped, others cannot', async () => {
  await receive('quote');
  assert.equal(find('Skip'), undefined);
  await tap('go:1:f:0:skip');
  assert.equal(sent().length, 1);
  await receive('Finn');
  await tapOn('Skip');
  assert.match(shown().text, /Size/);
});

test('a choice accepts the typed option, not anything else', async () => {
  await receive('quote'); await receive('Finn'); await tapOn('Skip');
  await receive('Huge');
  assert.match(shown().text, /Size/);
  await receive('small');
  assert.match(shown().text, /Small/);
});

test('cancel works typed and as a button, in every step', async () => {
  await receive('quote');
  await tapOn('Cancel');
  assert.equal((await person()).flow, null);
  await receive('quote');
  await receive('cancel');
  assert.equal((await person()).flow, null);
  const count = sent().length;
  await receive('Finn');
  assert.equal(sent().length, count, 'nothing listens any more');
});

test('an old button of an earlier step does nothing', async () => {
  await receive('quote'); await receive('Finn');
  const skip = find('Skip');
  await receive('finn@example.com');
  calls.length = 0;
  await tap(skip);
  assert.equal(sent().length, 0);
});

test('tapping Send twice makes one request', async () => {
  await receive('quote'); await receive('Finn'); await tapOn('Skip'); await tapOn('Small');
  const send = find('Send');
  await Promise.all([tap(send), tap(send)]);
  await tap(send);
  assert.equal((await all(requests)).length, 1);
});

test('the owner taking over ends the form, and it does not outlive a day', async () => {
  await receive('quote');
  await ownerSays('Hi, let me help');
  assert.equal((await person()).flow, null);
  await setup();
  await receive('quote');
  tick(25 * HOUR);
  calls.length = 0;
  await receive('Finn');
  assert.equal(sent().length, 0);
});

test('nobody else can press the buttons of a form, and paused chats stay quiet', async () => {
  await receive('quote');
  calls.length = 0;
  await tap('go:1:f:0:cancel', other);
  assert.equal(sent().length, 0);
  await press('chat:1:pause');
  await receive('Finn');
  await tap('go:1:f:0:cancel');
  assert.equal(sent().length, 0);
});

test('the owner can start a form in a chat, and it survives the command', async () => {
  await receive('hello');
  await ownerSays('.form lead');
  assert.equal(shown().text, 'Name?');
  await receive('Finn');
  assert.match(shown().text, /Email/);
});

test('field types are checked', async () => {
  const { readField } = await import('../tgcloud/lib/core/flow.js');
  const ok = (type, text, extra) => readField({ type, ...extra }, text);
  assert.equal(ok('number', ' 12 '), '12');
  assert.equal(ok('number', 'twelve'), null);
  assert.equal(ok('number', '0', { min: 1, max: 99 }), null);
  assert.equal(ok('number', '100', { min: 1, max: 99 }), null);
  assert.equal(ok('phone', '+91 98765 43210'), '+91 98765 43210');
  assert.equal(ok('phone', '12'), null);
  assert.equal(ok('email', 'a@b.co'), 'a@b.co');
  assert.equal(ok('email', 'a@b'), null);
  assert.equal(ok('date', '2027-02-30'), null);
  assert.equal(ok('date', '28/02/2027'), '2027-02-28');
  assert.equal(ok('text', '   '), null);
  assert.equal(ok('text', 'x'.repeat(1001)), null);
});

// --- catalogue and orders ---------------------------------------------------------
test('ordering: list, item, quantity, note, confirmation, then the owner decides', async () => {
  await receive('catalogue');
  assert.match(JSON.stringify(buttons()), /Cake.*₹500.*Bread/);
  await tapOn('Cake');
  assert.match(shown().text, /Chocolate/);
  await tapOn('Order');
  await receive('0');
  assert.match(shown().text, /how many/i);
  await receive('2');
  await tapOn('Skip');
  assert.match(shown().text, /Cake[\s\S]*2/);
  await tapOn('Send');
  const [order] = await all(requests);
  assert.deepEqual([order.kind, order.title, order.status], ['order', 'Cake, ₹500', 'new']);
  calls.length = 0;
  await botChat('/orders');
  assert.match(JSON.stringify(notices().at(-1).reply_markup), /menu:request:1/);
  await press('menu:request:1');
  const accept = calls.at(-1).params.reply_markup.inline_keyboard.flat().find((b) => b.text === 'accepted').callback_data;
  await press(accept);
  assert.equal((await all(requests))[0].status, 'accepted');
  assert.match(sentTexts().at(-1), /Cake[\s\S]*accepted/);
});

test('an order status that could not be told is still saved, and the owner hears why', async () => {
  await receive('catalogue'); await tapOn('Bread'); await tapOn('Order'); await receive('1'); await tapOn('Skip'); await tapOn('Send');
  tick(25 * HOUR);
  calls.length = 0;
  await press('menu:request_set:1:0');
  assert.equal(sent().length, 0);
  assert.match(notices().at(-1).text, /24 hours/);
  assert.equal((await all(requests))[0].status, 'accepted');
});

test('another owner sees and changes none of it', async () => {
  await receive('catalogue'); await tapOn('Bread'); await tapOn('Order'); await receive('1'); await tapOn('Skip'); await tapOn('Send');
  setConfig({ ...base, ownerIds: [1, 2] });
  const two = { id: 2, is_bot: false, first_name: 'Two' };
  calls.length = 0;
  await press('menu:request:1', two);
  await press('menu:request_set:1:0', two);
  assert.deepEqual(calls.filter((c) => c.method !== 'answerCallbackQuery'), []);
  assert.equal((await all(requests))[0].status, 'new');
});

test('an item that is gone or a broken button changes nothing', async () => {
  await receive('hi');
  calls.length = 0;
  for (const data of ['go:1:item:99', 'go:1:order:-1', 'go:1:nothing', 'go:1', 'go:99:items', 'go:1:book:0:5', 'go:1:slot:9:9', 'go:1:item:__proto__']) await tap(data);
  assert.deepEqual(sent(), []);
  assert.equal((await person()).flow, null);
});

// --- bookings ---------------------------------------------------------------------
const nine = T0 - 3 * HOUR; // today 09:00, now 12:00
test('booking: service, day, time, confirmation, and the owner knows', async () => {
  await receive('book');
  await tapOn('Haircut');
  const days = buttons().filter((b) => b.callback_data.includes(':day:'));
  assert.equal(days.length, 10 + 1, 'weekdays of two weeks');
  await tap(days[0].callback_data);
  const times = buttons().filter((b) => b.callback_data.includes(':slot:')).map((b) => b.text);
  assert.deepEqual(times, ['13:00', '14:00', '15:00', '16:00'], 'not in the past or within the notice');
  await tapOn('14:00');
  assert.match(shown().text, /Haircut[\s\S]*14:00/);
  assert.equal((await all(bookings)).length, 0);
  await tapOn('Book');
  const [booking] = await all(bookings);
  assert.deepEqual([booking.service, booking.startsAt, booking.endsAt, booking.status], ['Haircut', nine + 5 * HOUR, nine + 6 * HOUR, 'booked']);
  assert.match(notices().at(-1).text, /Haircut[\s\S]*Finn/);
});

test('no double booking, also for overlapping services and at the same moment', async () => {
  await receive('book');
  await receive('book', fromOther);
  const at = nine + 5 * HOUR;
  await Promise.all([tap(`go:1:book:0:${at}`), tap(`go:2:book:0:${at}`, other)]);
  assert.equal((await all(bookings)).length, 1);
  await tap(`go:2:book:1:${at + 1800}`, other);
  assert.equal((await all(bookings)).length, 1);
  assert.match(shown().text, /taken/i);
  await tap(`go:2:book:1:${at + HOUR}`, other);
  assert.equal((await all(bookings)).length, 2);
  await tap(`go:2:day:1:${nine - 9 * HOUR}`, other);
  assert.ok(!buttons().some((b) => ['14:00', '14:30', '15:00'].includes(b.text)));
});

test('times that are not offered cannot be booked', async () => {
  await receive('book');
  for (const at of [nine, nine + 5 * HOUR + 60, nine + 9 * HOUR, nine + 40 * 86400, nine + 5 * 86400]) await tap(`go:1:book:0:${at}`);
  assert.equal((await all(bookings)).length, 0);
});

test('the person can cancel, which frees the time and tells the owner; nobody else can', async () => {
  const at = nine + 5 * HOUR;
  await receive('book');
  await receive('book', fromOther);
  await tap(`go:1:book:0:${at}`);
  await tap('go:2:unbook:1', other);
  assert.equal((await all(bookings))[0].status, 'booked');
  await receive('book');
  await tapOn('Cancel');
  assert.equal((await all(bookings))[0].status, 'cancelled');
  assert.match(notices().at(-1).text, /cancel/i);
  await tap(`go:2:book:0:${at}`, other);
  assert.equal((await all(bookings)).filter((b) => b.status === 'booked').length, 1);
});

test('the owner sees bookings and cancels after a confirmation, and the person is told', async () => {
  await receive('book');
  await tap(`go:1:book:0:${nine + 5 * HOUR}`);
  await botChat('/bookings');
  assert.match(JSON.stringify(notices().at(-1).reply_markup), /menu:booking:1/);
  await press('menu:booking:1');
  await press('menu:booking_cancel:1');
  assert.equal((await all(bookings))[0].status, 'booked');
  await press('menu:booking_yes:1');
  assert.equal((await all(bookings))[0].status, 'cancelled');
  assert.match(sentTexts().at(-1), /cancel/i);
  const count = sent().length;
  await press('menu:booking_yes:1');
  assert.equal(sent().length, count, 'told once');
});

test('both sides are reminded, unless it was cancelled', async () => {
  await setup({ bookings: { ...base.bookings, reminder_hours: 1 } });
  await receive('book');
  await tap(`go:1:book:0:${nine + 5 * HOUR}`);
  await tap(`go:1:book:0:${nine + 6 * HOUR}`);
  await tap('go:1:unbook:2');
  tick(HOUR);
  calls.length = 0;
  await cron();
  assert.equal(sent().length, 1);
  assert.match(sentTexts()[0], /Haircut[\s\S]*14:00/);
  assert.equal(notices().length, 1);
  tick(HOUR);
  calls.length = 0;
  await cron();
  assert.equal(sent().length, 0);
  assert.equal((await all(jobs)).length, 0);
});

test('one person cannot fill the calendar', async () => {
  await receive('book');
  for (let i = 4; i < 8; i++) await tap(`go:1:book:0:${nine + i * HOUR}`);
  assert.equal((await all(bookings)).length, 3);
});

// --- people -----------------------------------------------------------------------
test('tags, memo and stage are kept, shown and searched', async () => {
  await receive('hi');
  await ownerSays('.tag VIP local');
  await ownerSays('.tag -local');
  await ownerSays('.memo Likes tea');
  await ownerSays('.stage active');
  const chat = await person();
  assert.deepEqual([chat.tags, chat.memo, chat.stage], [['vip'], 'Likes tea', 'active']);
  assert.equal(sent().length, 0, 'never visible in the chat');
  await botChat('/people vip');
  assert.match(JSON.stringify(notices().at(-1).reply_markup), /Finn/);
  await botChat('/people nobody');
  assert.equal(notices().at(-1).reply_markup, undefined);
  await botChat('/people fin');
  assert.match(JSON.stringify(notices().at(-1).reply_markup), /chat:1:panel/);
  await press('chat:1:record');
  assert.match(calls.at(-1).params.text, /vip[\s\S]*Likes tea/);
  await press('chat:1:stage.0');
  assert.equal((await person()).stage, 'new');
  await ownerSays('.stage nonsense');
  assert.equal((await person()).stage, 'new');
});

test('features and rules can be limited to tags', async () => {
  const rule = { match: 'exact', words: ['price'], reply: { text: 'Special' }, cooldown: 0 };
  await setup({ keywords: { rules: [{ ...rule, tags: ['vip'] }, { ...rule, reply: { text: 'Ten' } }] }, orders: { ...base.orders, tags: ['vip'] } });
  await receive('price');
  await receive('catalogue');
  assert.deepEqual(sentTexts(), ['Ten']);
  await ownerSays('.tag vip');
  await receive('price');
  await receive('catalogue');
  assert.equal(sentTexts()[1], 'Special');
  assert.equal(sent().length, 3);
});

// --- human and follow-up ------------------------------------------------------------
test('asking for a human alerts the owner, pauses the bot and offers Resume', async () => {
  await receive('quote');
  await receive('Talk to a human');
  assert.match(sentTexts().at(-1), /Olive/);
  const notice = notices().at(-1);
  assert.match(notice.text, /Finn/);
  assert.equal(notice.reply_markup.inline_keyboard[0][0].callback_data, 'chat:1:resume');
  const count = sent().length;
  await receive('catalogue');
  assert.equal(sent().length, count);
  await press('chat:1:resume');
  await receive('catalogue');
  assert.equal(sent().length, count + 1);
});

test('a follow-up is sent only when the person stayed silent', async () => {
  await receive('hi');
  await ownerSays('.followup 2h Any news?');
  await receive('hello', fromOther);
  await botChat('/followup @gina 2h Still there?');
  tick(HOUR);
  await receive('yes!');
  tick(HOUR);
  calls.length = 0;
  await cron();
  assert.deepEqual(sentTexts(), ['Still there?']);
  assert.equal((await all(jobs)).length, 0);
});

// --- settings -----------------------------------------------------------------------
test('modes switch work features as documented', async () => {
  const expected = { personal: [false, true, false, true, false, true], creator: [true, false, false, true, false, false], business: [true, false, true, false, false, false] };
  for (const [mode, values] of Object.entries(expected)) {
    setConfig({ ownerIds: [1], mode });
    const settings = await loadSettings(1);
    assert.deepEqual(['forms.enabled', 'forms.hidden', 'orders.enabled', 'orders.hidden', 'bookings.enabled', 'bookings.hidden'].map((n) => settings.get(n)), values, mode);
  }
  setConfig({ ownerIds: [1], mode: 'creator' });
  assert.equal((await loadSettings(1)).get('forms.list')[0].id, 'enquiry');
  setConfig({ ownerIds: [1], mode: 'business' });
  assert.equal((await loadSettings(1)).get('forms.list')[0].id, 'lead');
});

test('broken forms, items and services are refused with a reason', () => {
  const bad = {
    'forms.list': [[{ ...LEAD, fields: [] }], [{ ...LEAD, id: 'A b' }], [LEAD, LEAD], [{ ...LEAD, fields: [{ name: 'x', type: 'choice' }] }], [{ ...LEAD, fields: [{ name: 'x', type: 'magic' }] }], 'x'],
    'orders.items': [[{ price: '1' }], [{ name: '' }], [{ name: 'x', photo: 5 }], {}],
    'bookings.services': [[{ name: 'x' }], [{ name: 'x', minutes: 1 }], [{ name: 'x', minutes: 2000 }]],
  };
  for (const [name, values] of Object.entries(bad)) for (const value of values) assert.equal(typeof definitions[name].check(value), 'string', `${name} ${JSON.stringify(value)}`);
  assert.equal(definitions['forms.list'].check([LEAD]), null);
});

test('one failing work feature does not stop the others', async (t) => {
  t.mock.method(console, 'error', () => {});
  await receive('hi');
  failures.sendMessage = { code: 400 };
  await receive('quote');
  delete failures.sendMessage;
  assert.equal((await person()).flow, null, 'a question nobody saw is not waiting for an answer');
  await receive('catalogue');
  assert.match(shown().text, /./);
  assert.equal(queued.length, 0);
  assert.ok(OWNER);
});

test('booking stops at the last offered day, and a cancelled time can be booked again by the same person', async () => {
  await receive('book');
  await tap(`go:1:book:0:${nine + 21 * 86400 + 2 * HOUR}`);
  assert.equal((await all(bookings)).length, 0);
  const at = nine + 5 * HOUR;
  await tap(`go:1:book:0:${at}`);
  await tap('go:1:unbook:1');
  await tap(`go:1:book:0:${at}`);
  assert.deepEqual((await all(bookings)).map((b) => b.status), ['cancelled', 'booked']);
});

test('another owner cannot cancel a booking', async () => {
  await receive('book');
  await tap(`go:1:book:0:${nine + 5 * HOUR}`);
  setConfig({ ...base, ownerIds: [1, 2] });
  await press('menu:booking_yes:1', { id: 2, is_bot: false, first_name: 'Two' });
  assert.equal((await all(bookings))[0].status, 'booked');
});

test('buttons of a feature that was switched off do nothing, and the same status is told once', async () => {
  await receive('catalogue'); await tapOn('Bread'); await tapOn('Order'); await receive('1'); await tapOn('Skip'); await tapOn('Send');
  await press('menu:request_set:1:0');
  calls.length = 0;
  await press('menu:request_set:1:0');
  assert.equal(sent().length, 0);
  setConfig({ ...base, ownerIds: [1], orders: { ...base.orders, enabled: false } });
  await tap('go:1:item:0');
  assert.deepEqual(calls.filter((c) => c.method !== 'answerCallbackQuery' && c.params.business_connection_id), []);
});

test('Cancel under an answered question does not end the form', async () => {
  await receive('quote');
  const old = find('Cancel');
  await receive('Finn');
  await tap(old);
  assert.equal((await person()).flow.step, 1);
});
