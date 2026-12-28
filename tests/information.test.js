import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cache, calls, db, fetched, kv, web } from 'sdk';
import { nameHistory, secrets } from '../tgcloud/schema.js';
import { calculate } from '../tgcloud/lib/commands/calc.js';
import { base64Decode, base64Encode, sha256 } from '../tgcloud/lib/core/encoding.js';
import { FRIEND, botChat, connect, cron, notices, ownerSays, receive, reset, runTasks, sent, tick } from './support/helpers.js';

const setup = async (values = {}) => {
  reset({ welcome: { enabled: false }, ...values });
  await connect({ rights: { can_reply: true, can_delete_all_messages: true } });
  await receive('hello');
  calls.length = 0;
};
const say = async (text, extra) => { await ownerSays(text, extra); await runTasks(); };
const shown = () => calls.filter((c) => c.method === 'editMessageText').at(-1)?.params.text;
const last = () => notices().at(-1);
beforeEach(() => setup());

test('the calculator', () => {
  const cases = { '2+3*4': 14, '(2+3)*4': 20, '-2^2': -4, '2^3^2': 512, '10/4': 2.5, '200*10%': 20, '0.1+0.2': 0.3, '--3': 3, '2 * -3': -6, '1,000+1': 1001, 'sqrt(16)+pi*0': 4, '7 mod 4': 3 };
  for (const [input, value] of Object.entries(cases)) assert.equal(calculate(input), value, input);
});

test('the calculator refuses code and nonsense, and stays fast', () => {
  for (const bad of ['', '2+', '(1', '1)', '1 2', '1/0', 'process.exit()', 'constructor', 'a=1', '[]', '2**3', '1..2', '9^9^9', '('.repeat(5000), '1+'.repeat(5000), '`1`', 'sqrt', 'sqrt(-1)']) {
    assert.equal(calculate(bad), null, bad.slice(0, 20));
  }
});

test('hashing and base64 match the standard', () => {
  for (const text of ['', 'abc', 'നമസ്കാരം 👋', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(200)]) {
    assert.equal(sha256(text), createHash('sha256').update(text).digest('hex'));
    assert.equal(base64Encode(text), Buffer.from(text).toString('base64'));
    assert.equal(base64Decode(base64Encode(text)), text);
  }
  for (const bad of ['###', 'a', '/w==']) assert.equal(base64Decode(bad), null, bad);
});

test('offline commands show their result in the chat', async () => {
  const cases = { '.calc 2+2': /2\+2 = 4/, '.hash abc': /ba7816bf/, '.base64 abc': /YWJj/, '.base64 decode YWJj': /abc/, '.color #ff8000': /255, 128, 0/, '.color rgb(255,128,0)': /#FF8000/i, '.time': /12:00/, '.cal': /January 2027/, '.cal 2 2028': /February 2028[\s\S]*29/ };
  for (const [command, pattern] of Object.entries(cases)) { await say(command); assert.match(shown(), pattern, command); }
  assert.equal(fetched.length, 0);
  for (const bad of ['.calc 2+', '.color blurple', '.base64 decode ###', '.cal 13']) { const n = notices().length; await say(bad); assert.equal(notices().length, n + 1, bad); }
});

test('a command can use the message it replies to', async () => {
  await say('.calc', { reply_to_message: { message_id: 5, from: FRIEND, text: '6*7' } });
  assert.match(shown(), /42/);
});

test('online lookups', async () => {
  Object.assign(web, {
    frankfurter: { amount: 1, base: 'USD', date: '2026-12-24', rates: { INR: 92.89 } },
    'geocoding-api': { results: [{ name: 'Tokyo', country: 'Japan', latitude: 35.6, longitude: 139.7, population: 8e6, timezone: 'Asia/Tokyo' }] },
    'api.open-meteo': { current: { temperature_2m: 27.1, apparent_temperature: 30.5, relative_humidity_2m: 80, weather_code: 61, wind_speed_10m: 5 }, daily: { temperature_2m_max: [31], temperature_2m_min: [24], precipitation_probability_max: [70] } },
    dictionaryapi: [{ word: 'cat', meanings: [{ partOfSpeech: 'noun', definitions: [{ definition: 'A small animal.' }] }] }],
    wikipedia: { query: { pages: [{ title: 'Kathakali', extract: 'A dance.', fullurl: 'https://en.wikipedia.org/wiki/Kathakali' }] } },
    anilist: { data: { Media: { title: { romaji: 'Cowboy Bebop' }, episodes: 26, averageScore: 86, siteUrl: 'https://anilist.co/anime/1', description: 'In <b>space</b>.<br>' } } },
    'api.github.com/users/octocat': { login: 'octocat', name: 'Octo', public_repos: 8, followers: 9, html_url: 'https://github.com/octocat' },
    'api.github.com/repos/o/r': { full_name: 'o/r', description: 'D', stargazers_count: 5, language: 'C', html_url: 'https://github.com/o/r' },
    'itunes.apple': { results: [{ trackName: 'Telegram', sellerName: 'T', averageUserRating: 4.005, formattedPrice: 'Free', trackViewUrl: 'https://apps.apple.com/x' }] },
    ifsc: { BANK: 'State Bank', BRANCH: 'Main', CITY: 'Mumbai', IFSC: 'SBIN0000300', ADDRESS: 'A', STATE: 'MH' },
    'is.gd': { shorturl: 'https://is.gd/x' },
    'https://bit.ly/a': { url: 'https://example.com/long' },
  });
  const cases = {
    '.cur 100 usd inr': /9,?289/, '.weather Tokyo': /27[\s\S]*rain/i, '.time Tokyo': /15:30/, '.define cat': /small animal/, '.wiki kathakali': /A dance[\s\S]*wikipedia/,
    '.anime bebop': /In space\./, '.github octocat': /Octo/, '.github o/r': /5/, '.app telegram': /4\.0/, '.ifsc sbin0000300': /State Bank/,
    '.short https://example.com/a?b=c': /is\.gd\/x/, '.unshort https://bit.ly/a': /example\.com\/long/,
  };
  for (const [command, pattern] of Object.entries(cases)) { await say(command); assert.match(shown() ?? '', pattern, command); }
  assert.deepEqual(notices(), []);
  await say('.qr hello & bye');
  assert.match(sent().at(-1).params.photo, /data=hello%20%26%20bye$/);
});

test('links must be public http or https', async () => {
  for (const url of ['javascript:alert(1)', 'file:///etc/passwd', 'http://localhost/x', 'http://127.0.0.1', 'http://[::1]/', 'http://10.0.0.1/a', 'https://user:pw@example.com', 'ftp://example.com', 'http://2130706433/', 'http://printer.local/x', 'https://db.internal']) {
    await say(`.unshort ${url}`);
    await say(`.short ${url}`);
  }
  assert.equal(fetched.length, 0);
  assert.equal(notices().length, 22);
});

test('a service that is down, or finds nothing, is explained privately', async (t) => {
  t.mock.method(console, 'error', () => {});
  web.wikipedia = new TypeError('network');
  await say('.wiki kathakali');
  web.wikipedia = { status: 503, body: {} };
  await say('.wiki kathakali');
  web.dictionaryapi = { status: 404, body: {} };
  await say('.define asdf');
  web.ifsc = { unexpected: true, status: 200, body: null };
  await say('.ifsc SBIN0000300');
  assert.equal(shown(), undefined);
  assert.equal(notices().length, 4);
  assert.match(notices()[0].text, /Wikipedia/);
});

test('results are cached and every service has a daily limit', async () => {
  web.wikipedia = { query: { pages: [{ title: 'K', extract: 'A dance.', fullurl: 'https://en.wikipedia.org/wiki/K' }] } };
  await say('.wiki kathakali');
  await say('.wiki kathakali');
  assert.equal(fetched.length, 1);
  await setup({ information: { daily_limit: 1 } });
  web.wikipedia = { query: { pages: [{ title: 'K', extract: 'A dance.', fullurl: 'https://en.wikipedia.org/wiki/K' }] } };
  await say('.wiki one');
  await say('.wiki two');
  assert.equal(fetched.length, 1);
  assert.match(last().text, /limit/i);
  tick(86400);
  await receive('x');
  await say('.wiki two');
  assert.equal(fetched.length, 2);
});

test('.movie is hidden until its key is stored, and the key is never shown again', async () => {
  await say('.movie dune');
  assert.deepEqual(calls, []);
  await botChat('/help');
  assert.doesNotMatch(last().text, /\/movie/);
  await botChat('/key omdb s3cretkey');
  assert.equal(calls.filter((c) => c.method === 'deleteMessage').length, 1);
  assert.equal((await db.select().from(secrets).all()).length, 1);
  web.omdbapi = { Response: 'True', Title: 'Dune', Year: '2021', imdbRating: '8.0', Plot: 'Sand.', imdbID: 'tt1' };
  await say('.movie dune');
  assert.match(shown(), /Dune/);
  await botChat('/key');
  await botChat('/help');
  assert.doesNotMatch(JSON.stringify([calls, [...cache.data], [...kv.data]]), /s3cretkey/);
  await botChat('/key omdb off');
  assert.equal((await db.select().from(secrets).all()).length, 0);
});

test('Business mode has no information commands, in chats or the bot chat', async () => {
  await setup({ mode: 'business' });
  await say('.calc 1+1');
  assert.deepEqual(calls, []);
  await botChat('/calc 1+1');
  assert.doesNotMatch(last().text, /= 2/);
});

test('in the bot chat lookups answer there', async () => {
  await botChat('/calc 1+1');
  assert.match(last().text, /= 2/);
  web.wikipedia = { query: { pages: [{ title: 'K', extract: 'A dance.', fullurl: 'https://en.wikipedia.org/wiki/K' }] } };
  await botChat('/wiki k');
  await runTasks();
  assert.match(last().text, /A dance/);
  await botChat('/qr hi');
  assert.equal(calls.at(-1).method, 'sendPhoto');
  assert.equal(calls.at(-1).params.chat_id, 1);
});

test('.id, .whois and .json answer privately', async () => {
  await say('.id');
  assert.match(last().text, /50/);
  await say('.whois');
  assert.match(last().text, /Finn/);
  await say('.json', { reply_to_message: { message_id: 5, from: FRIEND, text: 'x'.repeat(9000) } });
  assert.match(last().text, /message_id/);
  assert.ok(last().text.length <= 4096);
  assert.equal(shown(), undefined);
});

test('.history is off by default, records changes when on, and can be cleared and expires', async () => {
  const named = (first_name) => ({ chat: { id: FRIEND.id, type: 'private', first_name } });
  await receive('x', named('Finnegan'));
  assert.equal((await db.select().from(nameHistory).all()).length, 0);
  await setup({ history: { enabled: true, days: 30 } });
  await receive('x', named('Finnegan'));
  await receive('x', named('Finnegan'));
  assert.equal((await db.select().from(nameHistory).all()).length, 1);
  await say('.history');
  assert.match(last().text, /Finn\b/);
  await say('.history clear');
  assert.equal((await db.select().from(nameHistory).all()).length, 0);
  await receive('x', named('Finn'));
  tick(31 * 86400);
  await cron();
  assert.equal((await db.select().from(nameHistory).all()).length, 0);
});
