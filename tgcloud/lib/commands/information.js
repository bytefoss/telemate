import { base64Decode, base64Encode, sha256 } from '../core/encoding.js';
import { publicLink } from '../core/links.js';
import { formatDate, formatTime, localTime, now } from '../core/time.js';
import { t } from '../locales/index.js';
import * as services from '../services/index.js';
import { getSecret } from '../services/secrets.js';
import { calculate } from './calc.js';

const needs = (run) => (context) => (context.input ? run(context) : { error: context.usage });
/** A command that shows what a service answers. `accept` turns the input into what the service gets, or null. */
const online = (name, ask, accept = (input) => input.slice(0, 200)) => ({
  name, slow: true,
  run: needs(async ({ input, settings, usage }) => {
    const value = accept(input.trim());
    return value ? { text: await ask(value, settings.get('information.daily_limit')) } : { error: usage };
  }),
});

// --- offline ----------------------------------------------------------------
const calc = {
  name: 'calc',
  run: needs(({ input }) => {
    const value = calculate(input);
    return value === null ? { error: t('calc_error') } : { text: `${input.trim()} = ${value}` };
  }),
};
const hash = { name: 'hash', run: needs(({ input }) => ({ text: `SHA-256: ${sha256(input)}` })) };
const base64 = {
  name: 'base64',
  run: needs(({ input }) => {
    const [, encoded] = /^decode\s+([\s\S]+)$/i.exec(input) ?? [];
    const text = encoded ? base64Decode(encoded) : base64Encode(input);
    return text ? { text: text.slice(0, 4096) } : { error: t('base64_error') };
  }),
};

function readColor(input) {
  const [, hex] = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(input) ?? [];
  if (hex) return (hex.length === 3 ? [...hex].map((c) => c + c) : hex.match(/../g)).map((c) => parseInt(c, 16));
  const rgb = /^(?:rgb)?\s*\(?\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*\)?$/i.exec(input)?.slice(1).map(Number);
  return rgb?.every((n) => n <= 255) ? rgb : null;
}
const color = {
  name: 'color',
  run: needs(({ input, usage }) => {
    const rgb = readColor(input.trim());
    if (!rgb) return { error: usage };
    const [r, g, b] = rgb.map((n) => n / 255);
    const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
    const [light, range] = [(max + min) / 2, max - min];
    const hue = !range ? 0 : max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    const saturation = range ? range / (1 - Math.abs(2 * light - 1)) : 0;
    const percent = (n) => `${Math.round(n * 100)}%`;
    const hex = rgb.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase();
    return { text: `#${hex}\nrgb(${rgb.join(', ')})\nhsl(${Math.round(hue * 60) % 360}, ${percent(saturation)}, ${percent(light)})` };
  }),
};

const cal = {
  name: 'cal',
  run({ args, settings, usage }) {
    const today = localTime(now(), settings.get('timezone'));
    const [, m = today.month, y = today.year] = /^(\d{1,2})?(?:\s+(\d{4}))?$/.exec(args) ?? [null, 0];
    const [month, year] = [Number(m), Number(y)];
    if (month < 1 || month > 12) return { error: usage };
    const first = new Date(Date.UTC(year, month - 1, 1));
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells = [...Array((first.getUTCDay() + 6) % 7).fill('  '), ...Array.from({ length: days }, (_, i) => String(i + 1).padStart(2))];
    const rows = [`${first.toLocaleString('en', { month: 'long', timeZone: 'UTC' })} ${year}`, 'Mo Tu We Th Fr Sa Su'];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7).join(' '));
    const text = rows.join('\n');
    return { text, entities: [{ type: 'pre', offset: 0, length: text.length }] };
  },
};

// --- online -----------------------------------------------------------------
const time = {
  name: 'time', slow: true,
  async run({ args, settings }) {
    const place = args ? await services.findPlace(args.slice(0, 100), settings.get('information.daily_limit')) : null;
    const timeZone = place?.timezone ?? settings.get('timezone');
    return { text: `${place?.name ?? timeZone}: ${formatTime(now(), timeZone)}, ${formatDate(now(), timeZone)}` };
  },
};
const cur = {
  name: 'cur', slow: true,
  async run({ args, settings, usage }) {
    const [, amount = '1', from, to] = /^(?:([\d,]+(?:\.\d+)?)\s+)?([a-z]{3})\s+(?:(?:to|in)\s+)?([a-z]{3})$/i.exec(args) ?? [];
    if (!from) return { error: usage };
    return { text: await services.convert(Number(amount.replaceAll(',', '')), from.toUpperCase(), to.toUpperCase(), settings.get('information.daily_limit')) };
  },
};
const movie = {
  name: 'movie', slow: true, requires: 'omdb',
  run: needs(async ({ input, ownerId, settings }) => ({
    text: await services.movie(input.slice(0, 200), settings.get('information.daily_limit'), await getSecret(ownerId, 'omdb')),
  })),
};
const qr = {
  name: 'qr', sends: true,
  run: needs(({ input, usage }) => (input.length <= 900 ? { request: { method: 'sendPhoto', params: { photo: services.qrUrl(input) } } } : { error: usage })),
};
const repository = (input) => (/^[\w-]{1,39}(?:\/[\w.-]{1,100})?$/.test(input) ? input : null);
const bankCode = (input) => (/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(input) ? input.toUpperCase() : null);

export const tl = {
  name: 'tl', slow: true,
  async run({ args, replied, ownerId, settings, usage }) {
    const [, to = 'en', typed] = /^(?:([a-z]{2,3}(?:-[a-z]{2,4})?)(?=\s|$))?\s*([\s\S]*)$/i.exec(args);
    const text = typed || replied?.text;
    if (!text || text.length > 500) return { error: usage };
    const translated = await services.translate(text, to.toLowerCase(), settings.get('information.daily_limit'));
    // The other person knows what they wrote; only the owner needs it in another language.
    return { text: translated, private: !typed && replied.from?.id !== ownerId };
  },
};

export const information = [
  calc, cur, online('weather', services.weather), time, cal, online('define', services.define), online('wiki', services.wiki), movie,
  online('anime', services.anime), online('github', services.github, repository), online('app', services.app), online('ifsc', services.ifsc, bankCode),
  online('short', services.shorten, publicLink), online('unshort', services.expand, publicLink), qr, color, hash, base64,
];
