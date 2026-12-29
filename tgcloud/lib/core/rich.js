import { fill } from '../locales/index.js';

/*
 * A text the owner wrote is a string, or { html } when it has formatting. `html` uses the tags
 * of Telegram's "Rich HTML style" and is sent as a rich message.
 * https://core.telegram.org/bots/api#rich-message-formatting-options
 */
const MAX_HTML = 20000; // Telegram allows 32768 characters of text; a queued message must stay small
const TAGS = new Set(`a b strong i em u ins s strike del code mark sub sup br tg-spoiler tg-reference tg-emoji tg-time tg-math
  h1 h2 h3 h4 h5 h6 p pre footer hr ul ol li input blockquote cite aside details summary table caption tr th td tg-math-block
  img video audio tg-document figure figcaption tg-map tg-collage tg-slideshow tg-button tg-button-row`.split(/\s+/));

const NOT_ALLOWED = 'which Telegram does not allow in messages sent for you';
const DEAD_BUTTONS = {
  web_app: NOT_ALLOWED, switch_inline_query: NOT_ALLOWED, switch_inline_query_current_chat: NOT_ALLOWED, switch_inline_query_chosen_chat: NOT_ALLOWED,
  callback_data: 'which would do nothing',
};

export const isRich = (text) => typeof text === 'object' && text !== null;

export const escapeHtml = (text) => text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
const decode = (html) => html.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (whole, decimal, hex, name) => {
  if (name) return ENTITIES[name] ?? whole;
  const code = decimal ? Number(decimal) : parseInt(hex, 16);
  return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});

// An address people would lose without the formatting, unless the text already shows it.
const withAddress = (whole, href, inner) => {
  const target = /^(?:https?:\/\/|mailto:|tel:)/i.test(href) ? href.replace(/^(?:mailto|tel):/i, '') : '';
  const bare = (value) => value.replace(/<[^>]+>|\uE000\d+\uE001/g, '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  return !target || bare(inner) === bare(target) ? inner : `${inner} (${target})`;
};
const numbered = (list, start) => {
  let number = Number(/\sstart="(\d+)"/i.exec(start)?.[1] ?? 1);
  return list.replace(/<li\b[^>]*>(\s*<p>)?/gi, () => `${number++}. `);
};

// A line break in HTML is only a space, and nothing at all beside a block. Code keeps its lines.
const BLOCK = '</?(?:p|h[1-6]|ul|ol|li|table|caption|tr|t[dh]|blockquote|aside|details|summary|pre|hr|br|footer|fig|img|video|audio|tg-(?:button-row|map|collage|slideshow|math-block|document))';
const BESIDE = [new RegExp(`\\s*\\n\\s*(?=${BLOCK})`, 'gi'), new RegExp(`(${BLOCK}[^>]*>)\\s*\\n\\s*`, 'gi')];
const oneLine = (html) => html.split(/(<pre\b[\s\S]*?<\/pre>)/i)
  .map((part, i) => (i % 2 ? part : part.replace(BESIDE[0], '').replace(BESIDE[1], '$1').replace(/\s*\n\s*/g, ' ').trim())).join('');

/** Lays out HTML as lines of text. */
function flatten(html) {
  return decode(oneLine(html)
    .replace(/((?:[^>\s]|<\/(?:b|strong|i|em|u|ins|s|strike|del|code|mark|su[bp]|a|tg-spoiler|tg-button)>))\s*(?=<(?:([ou]l)|p|h[1-6r]|pre|table|blockquote|aside|details|figure|tg-(?:map|collage|slideshow|math-block|button-row))\b)/gi, (whole, end, list) => `${end}\n${list ? '' : '\n'}`)
    .replace(/<tg-button(\s[^>]*)>([\s\S]*?)<\/tg-button>\s*/gi, (whole, attributes, label) => {
      const value = /\s(?:url|text)="([^"]*)"/i.exec(attributes)?.[1];
      return `${label}${value ? `: ${value}` : ''}\n`;
    })
    .replace(/<tg-map\b[^>]*?\blat="([^"]*)"[^>]*?\blong="([^"]*)"[^>]*>/gi, 'https://www.google.com/maps?q=$1,$2\n\n')
    .replace(/<cite>/gi, '\n')
    .replace(/<a\s[^>]*?href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, withAddress)
    .replace(/<img\s[^>]*?src="tg:[^>]*?alt="([^"]*)"[^>]*>/gi, '$1')
    .replace(/<(?:img|video|audio|tg-document)\s[^>]*?src="(https?:[^"]*)"[^>]*>/gi, '$1\n')
    .replace(/<ol\b([^>]*)>(?:(?!<[ou]l\b)[\s\S])*?<\/ol>/gi, numbered)
    .replace(/<li\b[^>]*>\s*<input\b([^>]*)>/gi, (whole, attributes) => (/\schecked\b/i.test(attributes) ? '[x] ' : '[ ] '))
    .replace(/<br\s*\/?>/gi, '\n').replace(/<hr\s*\/?>/gi, '---\n\n')
    .replace(/<li\b[^>]*>(\s*<p>)?/gi, '- ').replace(/<\/p>(?=\s*<\/(li|td|th|blockquote|details)>)/gi, '')
    .replace(/<\/t[dh]>(?=\s*<t[dh]\b)/gi, ' | ').replace(/<\/(li|tr|summary|caption)>\s*/gi, '\n')
    .replace(/<\/(p|h[1-6]|pre|ul|ol|table|blockquote|aside|details|footer|figure|tg-(?:math-block|collage|slideshow))>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
}

/** The text without its formatting: for lists, logs, the AI, and people when nothing else can be sent. */
export const plain = (text) => (isRich(text) ? flatten(text.html) : text);

// --- ordinary messages, which need no Telegram Premium --------------------------------------
// https://core.telegram.org/bots/api#html-style
const ORDINARY = new Set('b strong i em u ins s strike del code pre tg-spoiler blockquote a tg-emoji tg-time p br'.split(' '));
const INSTEAD = { h1: 'b', h2: 'b', h3: 'b', h4: 'b', h5: 'b', h6: 'b', th: 'b', summary: 'b', mark: 'b', aside: 'blockquote' };
const WEB_LINK = /^<a\s[^>]*?href="(?:https?:\/\/|tg:\/\/user\?)/i;
const ROW = /<tg-button-row\b[\s\S]*?<\/tg-button-row>/gi;
const attribute = (attributes, name) => decode(new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(attributes)?.[1] ?? '');

function keyboardRow(html) {
  return [...html.matchAll(/<tg-button(\s[^>]*)>([\s\S]*?)<\/tg-button>/gi)].flatMap(([, attributes, label]) => {
    const [url, copy, style] = ['url', 'text', 'style'].map((name) => attribute(attributes, name));
    if (!url && !copy) return [];
    return [{ text: flatten(label), ...(url ? { url } : { copy_text: { text: copy } }), ...(['danger', 'success', 'primary'].includes(style) && { style }) }];
  });
}

/**
 * The closest an ordinary message can get: { html, buttons, same }. `same` says that nothing is
 * missing from it, so there is no need for a rich message.
 */
export function ordinary(source) {
  const body = source.replace(/(?:<tg-button-row\b(?:(?!<\/tg-button-row>)[\s\S])*<\/tg-button-row>\s*)+$/i, '');
  const tags = [...body.matchAll(/<(\/?)([a-z][\w-]*)[^>]*>/gi)];
  const same = tags.every(([tag, close, name]) => ORDINARY.has(name.toLowerCase()) && (close || name.toLowerCase() !== 'a' || WEB_LINK.test(tag)))
    && [...source.slice(body.length).matchAll(/<tg-button(\s[^>]*)>/gi)].every(([, attributes]) => /^(url|copy_text)$/.test(attribute(attributes, 'type')));

  // Tags that stay are swapped for numbers, so that they survive the layout and the escaping.
  const kept = [];
  const keep = (tag) => `\uE000${kept.push(tag) - 1}\uE001`;
  const marked = source.replace(/[\uE000\uE001]/g, '').replace(ROW, '')
    .replace(/<pre>\s*<code>([\s\S]*?)<\/code>\s*<\/pre>/gi, '<pre>$1</pre>')
    .replace(/(<a\s[^>]*>)([\s\S]*?)<\/a>/gi, (whole, open, inner) => (WEB_LINK.test(open) ? `${keep(`<a href="${escapeHtml(attribute(open, 'href'))}">`)}${inner}${keep('</a>')}` : whole))
    .replace(/<(\/?)([a-z][\w-]*)([^>]*)>/gi, (tag, close, found) => {
      const name = found.toLowerCase();
      if (INSTEAD[name]) return close ? keep(`</${INSTEAD[name]}>`) + tag : tag + keep(`<${INSTEAD[name]}>`);
      if (['a', 'p', 'br'].includes(name) || !ORDINARY.has(name)) return tag;
      if (['pre', 'blockquote'].includes(name)) return close ? keep(tag) + tag : tag + keep(tag);
      return keep(tag);
    });
  const text = flatten(marked);
  const html = escapeHtml(text).replace(/\n+(?=\uE000(\d+)\uE001)/g, (lines, n) => (kept[n] === '</blockquote>' ? '' : lines)).replace(/\uE000(\d+)\uE001/g, (_, n) => kept[n])
    .replace(/(<blockquote[^>]*>)\n+/g, '$1');
  return { html, buttons: [...source.matchAll(ROW)].map(([row]) => keyboardRow(row)).filter((row) => row.length), same, empty: !text.replace(/\uE000\d+\uE001/g, '').trim() };
}

const toHtml = (text) => (isRich(text) ? text.html : text.split(/\n{2,}/).filter((part) => part.trim())
  .map((part) => `<p>${escapeHtml(part.trim()).replaceAll('\n', '<br>')}</p>`).join(''));

/** Puts texts below each other, with an empty line between. Missing ones are left out. */
export function join(...texts) {
  const parts = texts.filter(Boolean);
  return parts.some(isRich) ? { html: parts.map(toHtml).join('') } : parts.join('\n\n');
}

/** Replaces {name} in a text. Values come from other people, so in HTML they are escaped. */
export const fillText = (text, vars) => (isRich(text)
  ? { html: fill(text.html, Object.fromEntries(Object.entries(vars).map(([name, value]) => [name, escapeHtml(String(value))]))) }
  : fill(text, vars));

export function richProblem({ html, ...rest }) {
  if (typeof html !== 'string' || Object.keys(rest).length) return 'must be text, or { html } with formatted text';
  if (html.length > MAX_HTML) return `must be at most ${MAX_HTML} characters with its formatting`;
  const unknown = [...html.matchAll(/<\/?([a-z][\w-]*)/gi)].find(([, name]) => !TAGS.has(name.toLowerCase()));
  if (unknown) return `has <${unknown[1]}>, which Telegram does not know`;
  for (const [, type] of html.matchAll(/<tg-button(?=\s)[^>]*?\stype\s*=\s*["']?(\w+)/gi)) {
    const reason = DEAD_BUTTONS[type.toLowerCase()];
    if (reason) return `has a "${type}" button, ${reason}`;
  }
  return plain({ html: html.replace(/<hr\b[^>]*>/gi, '') }) || /<(img|video|audio|tg-document|tg-map)\b/i.test(html) ? null : 'must not be empty';
}

// --- what people format in Telegram itself --------------------------------------------------
const link = (href, inner) => `<a href="${escapeHtml(href)}">${inner}</a>`;
const tag = (name) => (inner) => `<${name}>${inner}</${name}>`;
const INLINE = {
  bold: tag('strong'), italic: tag('em'), underline: tag('u'), strikethrough: tag('s'), spoiler: tag('tg-spoiler'), code: tag('code'),
  marked: tag('mark'), subscript: tag('sub'), superscript: tag('sup'),
  text_link: (inner, { url }) => link(url, inner), text_mention: (inner, { user }) => link(`tg://user?id=${user.id}`, inner),
};
const codeBlock = (inner, { language }) => (language ? `<pre><code class="language-${escapeHtml(language)}">${inner}</code></pre>` : `<pre>${inner}</pre>`);
const BLOCKS = {
  blockquote: (inner) => `<blockquote>${inner.replaceAll('\n', '<br>')}</blockquote>`,
  expandable_blockquote: (inner) => `<blockquote expandable>${inner.replaceAll('\n', '<br>')}</blockquote>`,
  pre: codeBlock,
};

/** The part of a text from `start` to `end`. Entities never overlap partly, so they nest like tags. */
function inline(text, entities, start, end) {
  let html = '';
  let at = start;
  for (const [i, entity] of entities.entries()) {
    const [from, to] = [Math.max(entity.offset, start), Math.min(entity.offset + entity.length, end)];
    if (from < at || from >= to) continue;
    html += escapeHtml(text.slice(at, from)) + INLINE[entity.type](inline(text, entities.slice(i + 1), from, to), entity);
    at = to;
  }
  return html + escapeHtml(text.slice(at, end));
}

function fromEntities(text, all, start, end) {
  const inside = all.filter(({ offset, length }) => offset < end && offset + length > start).sort((a, b) => a.offset - b.offset || b.length - a.length);
  const entities = inside.filter(({ type }) => Object.hasOwn(INLINE, type));
  const blocks = inside.filter(({ type }) => Object.hasOwn(BLOCKS, type));
  if (!entities.length && !blocks.length) return text.slice(start, end);
  const paragraphs = (from, to) => [...text.slice(from, to).matchAll(/(?:[^\n]|\n(?!\n))+/g)].map((part) => {
    const [lead] = /^\n*/.exec(part[0]);
    const [tail] = /\n*$/.exec(part[0]);
    const [first, last] = [from + part.index + lead.length, from + part.index + part[0].length - tail.length];
    return first < last ? `<p>${inline(text, entities, first, last).replaceAll('\n', '<br>')}</p>` : '';
  }).join('');
  let html = '';
  let at = start;
  for (const block of blocks) {
    const [from, to] = [Math.max(block.offset, start), Math.min(block.offset + block.length, end)];
    if (from < at) continue;
    html += paragraphs(at, from) + BLOCKS[block.type](inline(text, entities, from, to), block);
    at = to;
  }
  return { html: html + paragraphs(at, end) };
}

/** `text`, the start or end of what the owner wrote after a command (`args`), with its formatting. */
export function formatted(message, args, text = args) {
  const whole = message.text ?? message.caption;
  if (message.html && text === whole) return { html: message.html };
  const start = whole.trimEnd().length - args.length + (args.startsWith(text) ? 0 : args.length - text.length);
  return fromEntities(whole, message.entities ?? message.caption_entities ?? [], start, start + text.length);
}

// --- received rich messages -----------------------------------------------------------------
const richText = (text) => {
  if (typeof text === 'string') return escapeHtml(text);
  if (Array.isArray(text)) return text.map(richText).join('');
  const { type } = text;
  if (type === 'custom_emoji') return escapeHtml(text.alternative_text);
  if (type === 'mathematical_expression') return `<tg-math>${escapeHtml(text.expression)}</tg-math>`;
  const inner = richText(text.text ?? '');
  if (type === 'url') return link(text.url, inner);
  if (type === 'email_address') return link(`mailto:${text.email_address}`, inner);
  if (type === 'phone_number') return link(`tel:${text.phone_number}`, inner);
  return Object.hasOwn(INLINE, type) ? INLINE[type](inner, text) : inner;
};
const credit = (block) => (block.credit ? `<cite>${richText(block.credit)}</cite>` : '');
const cell = ({ text, is_header: isHeader, colspan, rowspan }) => {
  const spans = [colspan > 1 && ` colspan="${colspan}"`, rowspan > 1 && ` rowspan="${rowspan}"`].filter(Boolean).join('');
  const name = isHeader ? 'th' : 'td';
  return `<${name}${spans}>${richText(text ?? '')}</${name}>`;
};
const checkbox = (item) => (item.has_checkbox ? `<input type="checkbox"${item.is_checked ? ' checked' : ''}>` : '');
// A single paragraph in a list item needs no <p>.
const itemBody = ({ blocks }) => (blocks.length === 1 && blocks[0].type === 'paragraph' ? richText(blocks[0].text) : fromBlocks(blocks));
const RICH_BLOCKS = {
  paragraph: ({ text }) => `<p>${richText(text)}</p>`,
  heading: ({ text, size }) => `<h${size}>${richText(text)}</h${size}>`,
  pre: (block) => codeBlock(richText(block.text), block),
  footer: ({ text }) => `<footer>${richText(text)}</footer>`,
  divider: () => '<hr>',
  mathematical_expression: ({ expression }) => `<tg-math-block>${escapeHtml(expression)}</tg-math-block>`,
  list({ items }) {
    const name = items.some((item) => item.value !== undefined) ? 'ol' : 'ul';
    return `<${name}>${items.map((item) => `<li>${checkbox(item)}${itemBody(item)}</li>`).join('')}</${name}>`;
  },
  blockquote: (block) => `<blockquote>${fromBlocks(block.blocks)}${credit(block)}</blockquote>`,
  expandable_blockquote: (block) => `<blockquote expandable>${fromBlocks(block.blocks)}${credit(block)}</blockquote>`,
  pullquote: (block) => `<aside>${richText(block.text)}${credit(block)}</aside>`,
  table: ({ cells, caption }) => `<table>${caption ? `<caption>${richText(caption)}</caption>` : ''}${cells.map((row) => `<tr>${row.map(cell).join('')}</tr>`).join('')}</table>`,
  details: ({ summary, blocks, is_open: isOpen }) => `<details${isOpen ? ' open' : ''}><summary>${richText(summary)}</summary>${fromBlocks(blocks)}</details>`,
};
/** Files, maps and buttons are left out: a received file may be one that disappears. */
const fromBlocks = (blocks) => blocks.map((block) => (Object.hasOwn(RICH_BLOCKS, block.type) ? RICH_BLOCKS[block.type](block) : '')).join('');

/** A received message whose rich content, if it has any, can also be read as `text` and `html`. */
export function readable(message) {
  const replied = message.reply_to_message && { reply_to_message: readable(message.reply_to_message) };
  if (!message.rich_message) return { ...message, ...replied };
  const html = fromBlocks(message.rich_message.blocks);
  return { ...message, ...replied, html, text: plain({ html }) || undefined };
}
