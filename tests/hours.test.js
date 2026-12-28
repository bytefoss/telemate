import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOpen, nextOpening, parseHolidays, parseWeek } from '../tgcloud/lib/core/hours.js';
import { nextClock, parseWhen } from '../tgcloud/lib/core/time.js';
import { T0, botChat, connect, notices, receive, reset, sent, sentTexts, tick } from './support/helpers.js';

const IST = 'Asia/Kolkata';
const HOUR = 3600;
const WEEK = 'mon-fri 09:00-18:00; sat 10:00-13:00, 14:00-16:00';
const plan = (week, holidays = '') => ({ week: parseWeek(week), holidays: parseHolidays(holidays), timeZone: IST });

test('weekly hours are read, and mistakes refused', () => {
  assert.deepEqual(parseWeek(WEEK)[1], [[540, 1080]]);
  assert.deepEqual(parseWeek(WEEK)[6], [[600, 780], [840, 960]]);
  assert.equal(parseWeek(WEEK)[0], undefined);
  assert.deepEqual(Object.keys(parseWeek('Sat-Mon 09:00-10:00')).sort(), ['0', '1', '6']);
  assert.deepEqual(Object.keys(parseWeek('mon,wed 09:00-10:00')), ['1', '3']);
  for (const bad of ['', 'mon', 'mon 9-5', 'someday 09:00-10:00', 'mon 09:00-25:00', 'mon-fri']) assert.equal(parseWeek(bad), null, bad);
  assert.deepEqual(parseHolidays('2027-01-26 Republic Day; 2027-08-15'), ['2027-01-26', '2027-08-15']);
  for (const bad of ['26/01/2027', '2027-02-30', 'Diwali']) assert.equal(parseHolidays(bad), null, bad);
});

test('open and next opening, across nights, weekends and holidays', () => {
  const p = plan(WEEK);
  assert.equal(isOpen(p, T0), true); // Monday 12:00
  assert.equal(isOpen(p, T0 + 6 * HOUR), false); // 18:00 is closed
  assert.equal(nextOpening(p, T0 + 6 * HOUR), T0 + 21 * HOUR); // Tuesday 09:00
  assert.equal(nextOpening(p, T0 + 5 * 24 * HOUR + 1.5 * HOUR), T0 + 5 * 24 * HOUR + 2 * HOUR); // Saturday break
  assert.equal(nextOpening(p, T0 + 5 * 24 * HOUR + 5 * HOUR), T0 + 7 * 24 * HOUR - 3 * HOUR); // to Monday 09:00
  const holiday = plan(WEEK, '2027-01-04 today; 2027-01-05');
  assert.equal(isOpen(holiday, T0), false);
  assert.equal(nextOpening(holiday, T0), T0 + 45 * HOUR);
  const night = plan('mon 22:00-02:00');
  assert.equal(isOpen(night, T0 + 13 * HOUR), true); // Tuesday 01:00 still belongs to Monday
  assert.equal(isOpen(night, T0 + 14 * HOUR), false);
  assert.equal(isOpen(plan('sun 22:00-02:00', '2027-01-03'), T0 - 11 * HOUR), false);
});

test('clock times stay right when daylight saving changes', () => {
  const beforeChange = Date.UTC(2027, 2, 13, 17) / 1000; // Saturday 12:00 in New York, clocks change that night
  assert.equal(nextClock(9 * 60, beforeChange, 'America/New_York'), Date.UTC(2027, 2, 14, 13) / 1000);
});

test('schedule times: duration, clock, date and daily', () => {
  const at = (args) => parseWhen(args, T0, IST);
  assert.deepEqual(at('2h Call me'), { runAt: T0 + 2 * HOUR, daily: false, text: 'Call me' });
  assert.deepEqual(at('13:00 Lunch\nnow'), { runAt: T0 + HOUR, daily: false, text: 'Lunch\nnow' });
  assert.deepEqual(at('09:00 Hi'), { runAt: T0 + 21 * HOUR, daily: false, text: 'Hi' });
  assert.deepEqual(at('daily 09:00 Hi'), { runAt: T0 + 21 * HOUR, daily: true, text: 'Hi' });
  assert.deepEqual(at('2027-01-06 12:00 Hi'), { runAt: T0 + 48 * HOUR, daily: false, text: 'Hi' });
  for (const bad of ['', '13:00', 'later Hi', 'daily 2h Hi', '2026-01-01 12:00 Hi', '2027-02-30 12:00 Hi']) assert.equal(at(bad), null, bad);
});

test('outside the hours people hear once when the owner is back', async () => {
  reset({ welcome: { enabled: false }, hours: { week: WEEK } });
  await connect();
  await receive('hello');
  assert.equal(sent().length, 0, 'open');
  tick(7 * HOUR);
  await receive('hello');
  await receive('hello?');
  assert.equal(sent().length, 1);
  assert.match(sentTexts()[0], /05\/01\/2027 09:00/);
  tick(24 * HOUR);
  await receive('hello');
  assert.equal(sent().length, 2, 'once per closed period');
});

test('{hours} works in any text, and /hours opens its menu', async () => {
  reset({ hours: { week: WEEK }, welcome: { text: 'Open {hours}' } });
  await connect();
  await receive('hello');
  assert.equal(sentTexts()[0], `Open ${WEEK}`);
  await botChat('/hours');
  assert.ok(notices().at(-1).reply_markup.inline_keyboard.flat().some((b) => b.callback_data === 'menu:setting:hours.week'));
});

test('a quick status sets its own end time', async () => {
  reset();
  await connect();
  await botChat('/afk sleeping');
  assert.match(notices().at(-1).text, /20:00/);
  await botChat('/afk sleeping 1h');
  assert.match(notices().at(-1).text, /13:00/);
  await botChat('/afk');
  assert.ok(notices().at(-1).reply_markup.inline_keyboard.flat().some((b) => /driving/i.test(b.text)));
});
