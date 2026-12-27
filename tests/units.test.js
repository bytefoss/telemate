import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatDate, formatTime, inHours, isTimeZone, parseDuration } from '../tgcloud/lib/core/time.js';
import { regexProblem } from '../tgcloud/lib/core/regex.js';
import { windowOpen } from '../tgcloud/lib/core/window.js';
import { fill } from '../tgcloud/lib/locales/index.js';
import { findRule } from '../tgcloud/lib/features/keywords.js';
import { T0 } from './support/helpers.js';

const IST = 'Asia/Kolkata';

test('times are shown in the owner timezone, not UTC', () => {
  assert.equal(formatTime(T0, IST), '12:00');
  assert.equal(formatTime(T0, 'America/New_York'), '01:30');
  assert.equal(formatDate(Date.UTC(2027, 0, 4, 20) / 1000, IST), '05/01/2027');
});

test('midnight is 00:00', () => assert.equal(formatTime(Date.UTC(2027, 0, 4, 18, 30) / 1000, IST), '00:00'));

test('unknown timezones are rejected', () => {
  assert.equal(isTimeZone(IST), true);
  assert.equal(isTimeZone('Mars/Base'), false);
  assert.equal(isTimeZone(undefined), false);
});

test('active hours include the start, exclude the end and can cross midnight', () => {
  assert.equal(inHours(T0, IST, { from: '12:00', to: '13:00' }), true);
  assert.equal(inHours(T0, IST, { from: '11:00', to: '12:00' }), false);
  assert.equal(inHours(T0, IST, { from: '22:00', to: '13:00' }), true);
  assert.equal(inHours(T0, IST, { from: '22:00', to: '06:00' }), false);
});

test('durations', () => {
  assert.equal(parseDuration('30m'), 1800);
  assert.equal(parseDuration('1h30m'), 5400);
  assert.equal(parseDuration('2d'), 172800);
  for (const bad of ['', 'h', '10', '0m', '31d', '2hours', 'lunch', undefined]) assert.equal(parseDuration(bad), null, bad);
});

test('the 24-hour window closes after 24 hours and is closed when nothing was seen', () => {
  assert.equal(windowOpen({ lastInAt: T0 - 86000 }, T0), true);
  assert.equal(windowOpen({ lastInAt: T0 - 86400 }, T0), false);
  assert.equal(windowOpen({ lastInAt: null }, T0), false);
});

test('variables are filled once, so a name cannot inject another variable', () => {
  assert.equal(fill('Hi {first_name}, {owner_name}', { first_name: '{owner_name}', owner_name: 'O' }), 'Hi {owner_name}, O');
  assert.equal(fill('{unknown} {constructor}', {}), '{unknown} {constructor}');
});

const find = (rules, text) => findRule(rules, text, { ts: T0, tz: IST })?.reply.text;
const rule = (match, words, text, more) => ({ match, words, reply: { text }, ...more });

test('rule match types ignore case and outer spaces', () => {
  assert.equal(find([rule('exact', ['price'], 'P')], ' PRICE '), 'P');
  assert.equal(find([rule('exact', ['price'], 'P')], 'price list'), undefined);
  assert.equal(find([rule('contains', ['price'], 'P')], 'what is the Price?'), 'P');
  assert.equal(find([rule('starts_with', ['hello'], 'P')], 'Hello there'), 'P');
  assert.equal(find([rule('starts_with', ['hello'], 'P')], 'oh hello'), undefined);
  assert.equal(find([rule('regex', ['^order\\s+#?\\d+$'], 'P')], 'Order #42'), 'P');
  assert.equal(find([rule('contains', ['വില'], 'P')], 'വില എത്ര?'), 'P');
});

test('highest priority wins, then list order', () => {
  const rules = [rule('contains', ['a'], 'first'), rule('contains', ['a'], 'second'), rule('contains', ['a'], 'top', { priority: 5 })];
  assert.equal(find(rules, 'a'), 'top');
  assert.equal(find(rules.slice(0, 2), 'a'), 'first');
});

test('rules outside their active hours are skipped', () => {
  assert.equal(find([rule('contains', ['a'], 'x', { hours: { from: '18:00', to: '20:00' } })], 'a'), undefined);
});

test('empty text never matches', () => assert.equal(find([rule('regex', ['.*'], 'x')], ''), undefined));

test('regexes that could hang the bot are refused', () => {
  for (const bad of ['(a+)+$', '(a|aa)*b', 'a*a*a*b', '(a)\\1', '(?=a)a', '(?<n>a)\\k<n>', '[', '(a|a)'.repeat(30), 'a{1,300}a{1,300}a{1,300}b', 'a?'.repeat(40), 'x'.repeat(300)]) {
    assert.ok(regexProblem(bad), bad);
  }
  for (const good of ['^hi$', 'price|cost', '^order\\s+#?\\d+$', 'colou?r', '[+*]{2}', '(?:mon|tues)day', 'order.*(status|track)']) {
    assert.equal(regexProblem(good), null, good);
  }
});

test('the slowest accepted regexes finish quickly', () => {
  const started = performance.now();
  for (const source of ['a.*a.*b', '^.*a.*b', 'a+a+b']) {
    assert.equal(regexProblem(source), null, source);
    find([rule('regex', [source], 'x')], 'a'.repeat(4000));
  }
  assert.ok(performance.now() - started < 1000);
});
