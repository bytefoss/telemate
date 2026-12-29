import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { calls, db, failures, queued } from 'sdk';
import { jobs, logEntries, notes } from '../tgcloud/schema.js';
import { toRequest } from '../tgcloud/lib/core/reply.js';
import overview from '../tgcloud/endpoints/overview.js';
import { formatted, join, plain, readable, richProblem } from '../tgcloud/lib/core/rich.js';
import { setSetting } from '../tgcloud/lib/settings/index.js';
import { definitions } from '../tgcloud/lib/settings/definitions.js';
import send from '../tgcloud/endpoints/send.js';
import notesEndpoint from '../tgcloud/endpoints/notes.js';
import saveSetting from '../tgcloud/endpoints/saveSetting.js';
import planned from '../tgcloud/endpoints/planned.js';
import { FRIEND, OWNER, botChat, connect, cron, deliver, notices, ownerSays, press, receive, reset, runTasks, sent, tick } from './support/helpers.js';

const rich = (html) => ({ html });
const ctx = { initData: { user: OWNER } };
const setup = async (values = {}) => {
  reset({ welcome: { enabled: false }, ...values });
  await connect();
};
const htmlOf = (call) => call.params.rich_message?.html ?? (call.params.parse_mode === 'HTML' ? call.params.text : undefined);
const lastEdit = () => calls.findLast((c) => c.method === 'editMessageText');
const lastNote = async () => (await db.select().from(notes).all()).at(-1)?.reply;
const refuseRich = () => { failures.sendRichMessage = { code: 400, description: 'Bad Request: rich messages are not allowed' }; };
beforeEach(() => setup());

// --- the text itself ---
test('formatted text can be read without its formatting', () => {
  const html = '<h2>Menu &amp; prices</h2><p>Hi <strong>you</strong><br>there</p><ul><li>Tea</li><li><p>Cake</p></li></ul>'
    + '<table><tr><th>Day</th><th>Open</th></tr><tr><td>Mon</td><td>9</td></tr></table><hr><p>&#8377;5 &lt;b&gt;</p>';
  assert.equal(plain(rich(html)), 'Menu & prices\n\nHi you\nthere\n\n- Tea\n- Cake\n\nDay | Open\nMon | 9\n\n---\n\n₹5 <b>');
  assert.equal(plain('a < b'), 'a < b');
});

test('without formatting, buttons and maps keep their links and quotes their author', () => {
  const html = '<aside>Best cake<cite>Asha</cite></aside><tg-map lat="9.93" long="76.26" zoom="15"/>'
    + '<tg-button-row><tg-button type="url" style="success" url="https://example.com/?a=1&amp;b=2">Order</tg-button><tg-button type="copy_text" text="CAKE10">Copy code</tg-button><tg-button type="disabled">Sold out</tg-button></tg-button-row>';
  assert.equal(plain(rich(html)), 'Best cake\nAsha\n\nhttps://www.google.com/maps?q=9.93,76.26\n\nOrder: https://example.com/?a=1&b=2\nCopy code: CAKE10\nSold out');
});

test('without formatting, nothing that carries information is lost', () => {
  const same = { '<p>See <a href="https://example.com/?a=1&amp;b=2">our <b>shop</b></a>.</p>': 'See our shop (https://example.com/?a=1&b=2).',
    '<a href="https://example.com/">example.com</a>, <a href="https://example.com">https://example.com</a>': 'example.com, https://example.com',
    '<a href="mailto:a@example.com">Mail us</a> or <a href="tel:+911234">call</a>': 'Mail us (a@example.com) or call (+911234)',
    '<a href="#top">Up</a> <a href="tg://user?id=5">Asha</a><a name="x"></a>': 'Up Asha',
    '<img src="https://example.com/a.jpg"/>': 'https://example.com/a.jpg',
    '<figure><video src="https://example.com/a.mp4" tg-spoiler></video><figcaption>Tour<cite>Asha</cite></figcaption></figure>': 'https://example.com/a.mp4\nTour\nAsha',
    'Hi <img src="tg://emoji?id=5" alt="👍"/>': 'Hi 👍',
    '<ul>\n<li><input type="checkbox" checked>Flour</li>\n<li><input type="checkbox">Eggs</li>\n</ul>': '[x] Flour\n[ ] Eggs',
    '<ol><li>Mix</li><li><p>Bake</p></li></ol><ol start="3"><li>Eat</li></ol>': '1. Mix\n2. Bake\n\n3. Eat' };
  for (const [html, text] of Object.entries(same)) assert.equal(plain(rich(html)), text);
});

test('every style in the documentation of Telegram is accepted and sent unchanged', () => {
  const html = readFileSync(new URL('./support/rich-styles.html', import.meta.url), 'utf8');
  assert.equal(richProblem(rich(html)), null);
  assert.equal(toRequest({ text: rich(html) }, { first_name: 'Asha' }).params.rich_message.html, html);
  assert.doesNotMatch(plain(rich(html)), /<\/?[a-z]/);
});

// --- without Telegram Premium ---
test('what an ordinary message can show is sent as one, so it needs no Premium', () => {
  const html = '<p>Hi <strong>{first_name}</strong> &hellip;<br><a href="https://e.com/?a=1&amp;b=2">shop</a></p><p><em>x</em></p>\n<blockquote><p>q</p></blockquote><pre><code>  a &lt; b\n\n  c</code></pre>'
    + '<tg-button-row align="center"><tg-button type="url" style="success" url="https://e.com/?a=1&amp;b=2">Go &amp; see</tg-button><tg-button type="copy_text" text="C10">Copy</tg-button></tg-button-row>';
  const { method, params, fallback } = toRequest({ text: rich(html), buttons: [[{ text: 'Own', url: 'https://o.com' }]] }, { first_name: '<Asha>' });
  assert.equal(method, 'sendMessage');
  assert.equal(params.parse_mode, 'HTML');
  assert.equal(params.text, 'Hi <strong>&lt;Asha&gt;</strong> …\n<a href="https://e.com/?a=1&amp;b=2">shop</a>\n\n<em>x</em>\n\n<blockquote>q</blockquote>\n\n<pre>  a &lt; b\n\n  c</pre>');
  assert.equal(toRequest({ text: rich('a<blockquote>b</blockquote>c') }, {}).params.text, 'a\n\n<blockquote>b</blockquote>\n\nc');
  assert.deepEqual(params.reply_markup.inline_keyboard, [
    [{ text: 'Go & see', url: 'https://e.com/?a=1&b=2', style: 'success' }, { text: 'Copy', copy_text: { text: 'C10' } }], [{ text: 'Own', url: 'https://o.com' }]]);
  assert.equal(fallback.params.parse_mode, undefined);
  assert.match(fallback.params.text, /^Hi <Asha> …\nshop \(https/);
});

test('a block after loose text starts on its own line', () => {
  const html = 'Our <b>menu</b><ul><li>Tea<ul><li>Green</li></ul></li></ul>Hours<h2>Today</h2><table><caption>Prices</caption><tr><td>5</td></tr></table><tg-collage><img src="https://e.com/a.jpg"/></tg-collage>End<pre>x</pre>\nPick:\n<tg-button type="url" url="https://e.com">Go</tg-button>\n<tg-button type="disabled">No</tg-button>';
  assert.equal(plain(rich(html)), 'Our menu\n- Tea\n- Green\n\nHours\n\nToday\n\nPrices\n5\n\nhttps://e.com/a.jpg\n\nEnd\n\nx\n\nPick: Go: https://e.com\nNo');
});

test('styles that need Premium are replaced by the closest ordinary ones when refused', () => {
  const html = '<h2>Menu</h2><ul>\n<li><p>Tea</p></li>\n<li>Cake</li></ul><table><tr><th>Day</th><td>Mon</td></tr></table><p><mark>New</mark> x<sup>2</sup> <a href="mailto:a@e.com">Mail</a></p><tg-button-row><tg-button type="url" url="https://e.com">Go</tg-button></tg-button-row><p>End</p>';
  const { method, fallback } = toRequest({ text: rich(html) }, {});
  assert.equal(method, 'sendRichMessage');
  assert.equal(fallback.params.text, '<b>Menu</b>\n\n- Tea\n- Cake\n\n<b>Day</b> | Mon\n\n<b>New</b> x2 Mail (a@e.com)\n\nEnd');
  assert.deepEqual(fallback.params.reply_markup.inline_keyboard, [[{ text: 'Go', url: 'https://e.com' }]]);
  assert.match(fallback.fallback.params.text, /^Menu\n\n- Tea/);
  for (const needs of ['<hr/>a', '<p>a</p><img src="https://e.com/a.jpg"/>', '<p><a href="#x">a</a></p>', '<p>a <tg-button type="url" url="https://e.com">b</tg-button></p>', '<p>a</p><tg-button-row><tg-button type="disabled">b</tg-button></tg-button-row>', `<p><b>${'a'.repeat(4097)}</b></p>`]) {
    assert.equal(toRequest({ text: rich(needs) }, {}).method, 'sendRichMessage', needs.slice(0, 60));
  }
});

test('a text with only a button still says something, and one that is too long is cut without tags', () => {
  const only = toRequest({ text: rich('<tg-button-row><tg-button type="url" url="https://e.com">Go</tg-button></tg-button-row>') }, {});
  assert.deepEqual([only.method, only.fallback.params.text], ['sendRichMessage', 'Go: https://e.com']);
  const long = toRequest({ text: rich(`<h1>${'a'.repeat(5000)}</h1>`) }, {}).fallback.params;
  assert.deepEqual([long.text.length, long.parse_mode], [4096, undefined]);
});

test('a formatted caption is shown under an ordinary photo', () => {
  const { method, params } = toRequest({ text: rich('<p><b>Menu</b></p>'), media: { type: 'photo', file: 'F1' } }, {});
  assert.deepEqual([method, params], ['sendPhoto', { photo: 'F1', caption: '<b>Menu</b>', parse_mode: 'HTML' }]);
});

test('without Premium the owner is told once why headings are missing', async () => {
  await setup({ keywords: { rules: [{ match: 'contains', words: ['menu'], cooldown: 0, reply: { text: rich('<h2>Menu</h2>') } }] } });
  failures.sendRichMessage = { code: 400, description: 'Bad Request: RICH_MESSAGE_UNSUPPORTED' };
  for (let i = 0; i < 2; i += 1) { await receive('menu'); tick(2 * 86400); }
  assert.deepEqual([sent().at(-1).params.text, sent().at(-1).params.parse_mode], ['<b>Menu</b>', 'HTML']);
  assert.equal(notices().filter((n) => /Telegram Premium/.test(n.text)).length, 1);
});

test('a test message shows what people get with this account', async () => {
  const input = { text: rich('<h2>Menu</h2>') };
  await send(input, ctx);
  assert.equal(calls.at(-1).params.text, '<b>Menu</b>');
  const premium = { initData: { user: { ...OWNER, is_premium: true } } };
  await send(input, premium);
  assert.equal(calls.at(-1).method, 'sendRichMessage');
  assert.deepEqual([(await overview({}, ctx)).premium, (await overview({}, premium)).premium], [false, true]);
});

test('buttons that cannot work in a chat of the owner are refused', () => {
  const button = (attributes) => richProblem(rich(`<p>Hi <tg-button ${attributes}>x</tg-button></p>`));
  for (const type of ['web_app', 'switch_inline_query', 'switch_inline_query_current_chat', 'switch_inline_query_chosen_chat']) assert.match(button(`style="danger" type="${type}"`), new RegExp(`"${type}" button.*not allow`));
  assert.match(button('type=callback_data data="x"'), /"callback_data" button.*nothing/);
  for (const good of ['type="url" url="https://example.com"', 'type="copy_text" text="use type=web_app"', 'type="disabled"', 'type="login_url" url="https://example.com"']) assert.equal(button(good), null);
});

test('joining keeps plain texts plain and escapes them next to formatted ones', () => {
  assert.equal(join('a', undefined, 'b'), 'a\n\nb');
  assert.deepEqual(join('1 < 2\nx', rich('<p>b</p>')), rich('<p>1 &lt; 2<br>x</p><p>b</p>'));
});

test('unknown tags, empty and wrong values are refused', () => {
  assert.equal(richProblem(rich('<h1>Hi</h1><tg-spoiler>x</tg-spoiler>')), null);
  assert.equal(richProblem(rich('<img src="https://example.com/a.jpg">')), null);
  assert.match(richProblem(rich('<p>Hi</p><script>x</script>')), /<script>/);
  for (const empty of ['<p> </p>', '<hr/>', '<a name="top"></a>']) assert.match(richProblem(rich(empty)), /empty/);
  assert.match(richProblem(rich('x'.repeat(20001))), /20000/);
  assert.match(richProblem({ html: '<p>a</p>', markdown: 'b' }), /must be text/);
  assert.match(richProblem({}), /must be text/);
  assert.equal(definitions['welcome.text'].check(rich('<p>Hi</p>')), null);
  assert.ok(definitions['owner_name'].check(rich('<p>Hi</p>')), 'a name is not a message');
});

test('formatting made in Telegram becomes HTML', () => {
  const text = '.save x Hi bold & more\nquote\nend';
  const entities = [
    { type: 'bold', offset: 11, length: 4 }, { type: 'italic', offset: 11, length: 11 },
    { type: 'blockquote', offset: 23, length: 5 }, { type: 'text_link', offset: 29, length: 3, url: 'https://e.com/?a="b"' },
  ];
  assert.deepEqual(formatted({ text, entities }, 'x Hi bold & more\nquote\nend', 'Hi bold & more\nquote\nend'), rich(
    '<p>Hi <em><strong>bold</strong> &amp; more</em></p><blockquote>quote</blockquote><p><a href="https://e.com/?a=&quot;b&quot;">end</a></p>'));
  assert.deepEqual(formatted({ text: 'a\nb\n\n\nc\n', entities: [{ type: 'bold', offset: 0, length: 7 }] }, 'a\nb\n\n\nc'),
    rich('<p><strong>a<br>b</strong></p><p><strong>c</strong></p>'), 'bold across paragraphs');
  assert.equal(formatted({ text: '.x a@b.co', entities: [{ type: 'email', offset: 3, length: 6 }] }, 'a@b.co'), 'a@b.co');
  assert.equal(formatted({ text: '.x a b', entities: [{ type: 'bold', offset: 0, length: 2 }] }, 'a b'), 'a b', 'only the command was bold');
});

test('a received rich message is readable, without its files', () => {
  const p = (text) => ({ type: 'paragraph', text });
  const { text, html } = readable({ rich_message: { blocks: [
    { type: 'heading', size: 2, text: ['Hi ', { type: 'bold', text: '<you>' }] },
    { type: 'photo', photo: [{ file_id: 'x' }] },
    { type: 'list', items: [{ label: '1.', value: 1, blocks: [p('one')] }] },
    { type: 'details', summary: 'More', blocks: [p({ type: 'url', url: 'https://e.com', text: 'link' })] },
    { type: 'table', cells: [[{ text: 'a', is_header: true }, { text: 'b', colspan: 2 }]] },
  ] } });
  assert.equal(html, '<h2>Hi <strong>&lt;you&gt;</strong></h2><ol><li>one</li></ol><details><summary>More</summary><p><a href="https://e.com">link</a></p></details>'
    + '<table><tr><th>a</th><td colspan="2">b</td></tr></table>');
  assert.equal(text, 'Hi <you>\n\n1. one\n\nMore\nlink (https://e.com)\n\na | b');
});

// --- automatic replies ---
test('a formatted welcome is sent as a rich message, with the name escaped', async () => {
  await setup({ welcome: { text: rich('<h1>Hi {first_name}</h1>') } });
  await receive('hello', { chat: { id: FRIEND.id, type: 'private', first_name: '<a href="x">Finn</a>' } });
  assert.equal(sent().length, 1);
  assert.equal(sent()[0].method, 'sendRichMessage');
  assert.equal(htmlOf(sent()[0]), '<h1>Hi &lt;a href=&quot;x&quot;&gt;Finn&lt;/a&gt;</h1>');
});

test('when Telegram refuses it, the person gets a simpler message and the owner is told once', async () => {
  const reply = { text: rich('<h2>Ten</h2><p>{first_name}</p>'), buttons: [[{ text: 'Go', url: 'https://e.com' }]] };
  await setup({ keywords: { rules: [{ match: 'contains', words: ['price'], cooldown: 0, reply }] } });
  refuseRich();
  await receive('price');
  await receive('price');
  const texts = sent().filter((c) => c.method === 'sendMessage');
  assert.deepEqual(texts.map((c) => c.params.text), ['<b>Ten</b>\n\nFinn', '<b>Ten</b>\n\nFinn']);
  assert.equal(texts[0].params.reply_markup.inline_keyboard[0][0].text, 'Go');
  assert.equal(notices().filter((n) => /What Telegram says/.test(n.text)).length, 1);
});

test('a rich message that has to wait keeps its formatting', async () => {
  await setup({ welcome: { text: rich('<h1>Hi</h1>') } });
  failures.sendRichMessage = { code: 429, parameters: { retry_after: 5 } };
  await receive('hello');
  assert.equal(queued.length, 1);
  delete failures.sendRichMessage;
  await runTasks();
  assert.equal(htmlOf(sent().at(-1)), '<h1>Hi</h1>');
});

test('a file and a formatted text go out as one rich message', async () => {
  for (const [type, tag, kind] of [['photo', '<img src="tg://photo?id=file">', 'photo'], ['voice', '<audio src="tg://audio?id=file"></audio>', 'voice_note']]) {
    await setup({ keywords: { rules: [{ match: 'contains', words: ['menu'], reply: { text: rich('<h2>Menu</h2>'), media: { type, file: 'F1' } } }] } });
    await receive('menu');
    assert.deepEqual(sent()[0].params.rich_message, { html: `${tag}<h2>Menu</h2>`, media: [{ id: 'file', media: { type: kind, media: 'F1' } }] });
  }
  refuseRich();
  tick(100);
  await receive('menu');
  assert.deepEqual([sent().at(-1).method, sent().at(-1).params.caption, sent().at(-1).params.voice], ['sendVoice', '<b>Menu</b>', 'F1']);
});

test('the stranger question joins a formatted welcome', async () => {
  await setup({ filter: { enabled: true, text: 'Who are <you>?' }, welcome: { text: rich('<h1>Hi</h1>') } });
  await receive('hello');
  assert.equal(htmlOf(sent()[0]), '<h1>Hi</h1><p>Who are &lt;you&gt;?</p>');
});

test('forms and items can be formatted, and answers list the question as text', async () => {
  await setup({
    forms: { enabled: true, list: [{ id: 'f', title: 'F', words: ['form'], thanks: rich('<p><em>Thanks</em></p>'), fields: [{ name: 'n', type: 'number', question: rich('<p>How <strong>many</strong>?</p>') }] }] },
    orders: { enabled: true, items: [{ name: 'Cake & tea', price: '₹5', description: rich('<ul><li>Sweet</li></ul>') }] },
  });
  await receive('form');
  assert.equal(htmlOf(sent()[0]), 'How <strong>many</strong>?');
  await receive('lots');
  assert.match(htmlOf(sent()[1]), /^.+\n\nHow <strong>many/);
  await receive('3');
  assert.match(sent()[2].params.text, /How many\?\n3/);
  await receive('send');
  assert.equal(htmlOf(sent().at(-1)), '<em>Thanks</em>');
  assert.match(notices().at(-1).text, /How many\?\n3/);
  await press('go:1:item:0', FRIEND);
  assert.equal(htmlOf(lastEdit()), '<p>Cake &amp; tea, ₹5</p><ul><li>Sweet</li></ul>');
});

test('a formatted text below a plain one leaves the plain one as it was', () => {
  const request = toRequest({ text: join('Yes, {first_name} <3', rich('<p><em>AI</em></p>')) }, {});
  assert.equal(request.params.text, 'Yes, {first_name} &lt;3\n\n<em>AI</em>');
});

// --- commands ---
const bold = (text, word) => ({ entities: [{ type: 'bold', offset: text.indexOf(word), length: word.length }] });

test('.save, .filter and .button keep formatting typed in Telegram', async () => {
  let text = '.save price Only 500 today';
  await ownerSays(text, bold(text, '500'));
  assert.deepEqual(await lastNote(), { text: rich('<p>Only <strong>500</strong> today</p>') });
  await ownerSays('.get price');
  assert.equal(htmlOf(lastEdit()), 'Only <strong>500</strong> today');

  text = '.filter hours Open now';
  await ownerSays(text, bold(text, 'Open'));
  tick(3600);
  await receive('your hours?');
  assert.equal(htmlOf(sent().at(-1)), '<strong>Open</strong> now');

  text = '.button Menu | Menu https://e.com';
  await ownerSays(text, bold(text, 'Menu'));
  assert.equal(htmlOf(lastEdit()), '<strong>Menu</strong>');
});

test('.save on a rich message keeps it', async () => {
  const replied = { message_id: 5, from: OWNER, chat: { id: FRIEND.id }, rich_message: { blocks: [{ type: 'heading', size: 1, text: 'Hi' }] } };
  await ownerSays('.save hi', { reply_to_message: replied });
  assert.deepEqual(await lastNote(), { text: rich('<h1>Hi</h1>') });
});

test('a planned message keeps its formatting and is listed as text', async () => {
  await receive('hi');
  const text = '.schedule 2h Call me now';
  await ownerSays(text, bold(text, 'Call'));
  await ownerSays('.schedule list');
  assert.match(notices().at(-1).text, /Call me now/);
  assert.equal((await planned({}, ctx)).planned[0].text, 'Call me now');
  tick(7201);
  await cron();
  assert.equal(htmlOf(sent().at(-1)), '<strong>Call</strong> me now');
});

test('.sdm and .followup keep formatting', async () => {
  await connect({ rights: { can_reply: true, can_delete_all_messages: true } });
  await receive('hi');
  let text = '.sdm 10m Code 1234';
  await ownerSays(text, bold(text, '1234'));
  assert.equal(htmlOf(lastEdit()), 'Code <strong>1234</strong>');
  text = '.followup 2h Any news';
  await ownerSays(text, bold(text, 'news'));
  assert.deepEqual((await db.select().from(jobs).all()).at(-1).payload.text, rich('<p>Any <strong>news</strong></p>'));
});

test('a message typed in the bot chat for a setting keeps its formatting', async () => {
  const typed = (text) => deliver('message', { message_id: 1, from: OWNER, chat: { id: 1, type: 'private' }, text, entities: [{ type: 'bold', offset: 0, length: 2 }] });
  await press('menu:edit:welcome.text');
  await typed('Hi all');
  assert.match(notices().at(-1).text, /Hi all/);
  await press('menu:edit:owner_name');
  await typed('Olive');
  await setSetting({ ownerId: 1 }, 'welcome.enabled', true);
  await receive('hello');
  assert.equal(htmlOf(sent().at(-1)), '<strong>Hi</strong> all');
});

test('/get in the bot chat shows the rich message, or a simpler one when refused', async () => {
  await notesEndpoint({ action: 'save', name: 'a', reply: { text: rich('<h1>Hi</h1>') } }, ctx);
  await botChat('/get a');
  assert.equal(htmlOf(calls.at(-1)), '<h1>Hi</h1>');
  refuseRich();
  await botChat('/get a');
  assert.equal(calls.at(-1).params.text, '<b>Hi</b>');
});

// --- received rich messages ---
test('a rich message from a person is matched and logged like a text', async () => {
  await setup({ keywords: { rules: [{ match: 'contains', words: ['price'], reply: { text: 'Ten' } }] }, log: { enabled: true, chat: 1 } });
  await receive(undefined, { rich_message: { blocks: [{ type: 'paragraph', text: 'The price?' }] } });
  assert.equal(sent()[0].params.text, 'Ten');
  assert.equal((await db.select().from(logEntries).all())[0].text, 'The price?');
});

// --- the Mini App ---
test('the app sends a message to a person, now or later', async () => {
  await receive('hi');
  await send({ id: 1, text: rich('<h1>Offer</h1>') }, ctx);
  assert.equal(htmlOf(sent().at(-1)), '<h1>Offer</h1>');
  await send({ id: 1, text: 'Plain {first_name}', when: '2h' }, ctx);
  assert.equal((await db.select().from(jobs).all())[0].payload.text, 'Plain {first_name}');
  await assert.rejects(send({ id: 1, text: 'x', when: 'soon' }, ctx), /2h/);
  await assert.rejects(send({ id: 1, text: '' }, ctx), /text/);
  await assert.rejects(send({ id: 1, text: rich('<script>') }, ctx), /script/);
  await assert.rejects(send({ id: 99, text: 'x' }, ctx));
});

test('a message that could not be sent is an error in the app', async () => {
  await receive('hi');
  tick(25 * 3600);
  await assert.rejects(send({ id: 1, text: 'late' }, ctx), /bot chat/);
});

test('a test goes to the owner only, filled with sample values, and shows what Telegram says', async () => {
  const premium = { initData: { user: { ...OWNER, is_premium: true } } };
  await send({ text: rich('<h1>Hi {first_name}</h1>') }, premium);
  const call = calls.at(-1);
  assert.deepEqual([call.method, call.params.chat_id, call.params.business_connection_id], ['sendRichMessage', OWNER.id, undefined]);
  assert.doesNotMatch(htmlOf(call), /\{first_name\}/);
  refuseRich();
  await assert.rejects(send({ text: rich('<h1>Hi</h1>') }, premium), /not allowed/);
});

test('the app stores formatted settings, also for one chat', async () => {
  await receive('hi');
  const value = rich('<p><u>Away</u></p>');
  assert.deepEqual((await saveSetting({ name: 'away.text', value, chatId: 1 }, ctx)).value, value);
  await assert.rejects(saveSetting({ name: 'away.text', value: rich('<iframe>') }, ctx), /iframe/);
});
