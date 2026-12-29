import { regexProblem } from '../core/regex.js';
import { isRich, richProblem } from '../core/rich.js';
import { parseHolidays, parseWeek } from '../core/hours.js';
import { parseClock, parseDuration } from '../core/time.js';

// A setting is { type, default, check, … }. `type` decides how menus show and edit it.
// `check` returns null when a value is fine, or what it should have been.

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = (options) => (v) => (options.includes(v) ? null : `must be one of: ${options.join(', ')}`);
const whole = (min, max) => (v) =>
  Number.isInteger(v) && v >= min && v <= max ? null : `must be a whole number from ${min} to ${max}`;
const string = (max) => (v) =>
  typeof v === 'string' && v.trim() && v.length <= max ? null : `must be text of 1-${max} characters`;

/** For texts people receive, which may be formatted. */
export const message = (max) => (v) => (isRich(v) ? richProblem(v) : string(max)(v));

export const flag = (value, more) => ({
  type: 'flag', default: value, check: (v) => (typeof v === 'boolean' ? null : 'must be true or false'), ...more,
});
export const choice = (options, value, more) => ({ type: 'choice', options, default: value, check: oneOf(options), ...more });
export const number = (min, max, value) => ({ type: 'number', min, max, default: value, check: whole(min, max) });
export const optionalText = (max, more) => ({
  type: 'text', default: null, check: (v) => (v === null ? null : (more?.template ? message : string)(max)(v)), ...more,
});
export const customText = (value, check) => ({ type: 'text', default: value, check });
export const list = (value, check) => ({ type: 'list', default: value, check });
export const words = (value) => ({
  type: 'words', default: value,
  check: (v) => (Array.isArray(v) && v.length <= 50 && !v.some(string(50)) ? null : 'must be up to 50 words, separated by commas'),
});
export const clock = (value) => customText(value, (v) => (parseClock(v) === null ? 'must look like 21:00' : null));
export const week = () => customText(null, (v) =>
  (v === null || parseWeek(v) ? null : 'must look like "mon-fri 09:00-18:00; sat 10:00-13:00"'));
export const holidays = () => customText(null, (v) =>
  (v === null || parseHolidays(v) ? null : 'must look like "2027-01-26 Republic Day; 2027-08-15"'));
export const statuses = (value) => list(value, (v) =>
  (isObject(v) && Object.entries(v).every(([name, time]) => name === name.toLowerCase() && !string(30)(name) && parseDuration(time))
    ? null : 'must look like {"sleeping": "8h"}'));
export const hours = (value = null) => ({
  type: 'hours', default: value,
  check: (v) => (v === null || (parseClock(v?.from) !== null && parseClock(v?.to) !== null) ? null : 'must look like 09:00-18:00'),
});

/** A chat ID. Chosen with buttons, so menus do not offer to type it. */
export const savedChat = () => ({
  type: 'chat', default: null, check: (v) => (v === null || (Number.isSafeInteger(v) && v !== 0) ? null : 'must be a chat ID'),
});

/** File IDs, added with a command in the bot chat. */
export const photos = () => ({
  type: 'photos', default: [], check: (v) => (Array.isArray(v) && v.length <= 20 && !v.some(string(300)) ? null : 'must be up to 20 file IDs'),
});

/** What the owner typed, as a value for `check`. Unreadable input is passed on for `check` to refuse. */
export function parseInput({ type }, input) {
  const text = input.trim();
  if (type === 'number') return /^\d+$/.test(text) ? Number(text) : text;
  if (type === 'hours') {
    const match = /^(\d\d:\d\d)\s*[-–]\s*(\d\d:\d\d)$/.exec(text);
    return match ? { from: match[1], to: match[2] } : text;
  }
  if (type === 'words') return text.split(',').map((word) => word.trim()).filter(Boolean);
  if (type === 'list') {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

// --- replies, rules and commands ------------------------------------------
const MEDIA_TYPES = ['photo', 'video', 'animation', 'audio', 'voice', 'document'];
const isLink = (v) => typeof v === 'string' && /^https?:\/\/[^\s/]+\S*$/i.test(v);

export function replyProblem(reply) {
  if (!isObject(reply)) return 'needs a reply';
  const { text, media, buttons } = reply;
  if (text === undefined && media === undefined) return 'reply needs text or media';
  if (text !== undefined && message(4000)(text)) return `reply text ${message(4000)(text)}`;
  if (media !== undefined && !(MEDIA_TYPES.includes(media?.type) && !string(2000)(media.file))) {
    return `reply media needs a file and a type: ${MEDIA_TYPES.join(', ')}`;
  }
  const buttonsOk = buttons === undefined || (Array.isArray(buttons) && buttons.every((row) =>
    Array.isArray(row) && row.length && row.every((b) => !string(64)(b?.text) && isLink(b.url))));
  return buttonsOk ? null : 'buttons must be rows of { text, url } with http or https links';
}

export const noteProblem = ({ name, reply }) => (/^\S{1,32}$/.test(name) ? replyProblem(reply) : 'name must be one word of up to 32 characters');

const tagsProblem = words([]).check;

function ruleProblem(rule) {
  if (!isObject(rule)) return 'must be an object';
  const { id, match, words, priority = 0, cooldown = 0 } = rule;
  if (id !== undefined && !/^[\w-]{1,32}$/.test(id)) return 'id may use letters, digits, _ and - (up to 32)';
  const badMatch = oneOf(['exact', 'contains', 'starts_with', 'regex'])(match);
  if (badMatch) return `match ${badMatch}`;
  if (!Array.isArray(words) || !words.length || words.length > 50 || words.some(string(200))) {
    return 'words must be a list of 1-50 texts';
  }
  if (match === 'regex') {
    for (const source of words) if (regexProblem(source)) return `"${source}" ${regexProblem(source)}`;
  }
  if (rule.tags !== undefined && tagsProblem(rule.tags)) return `tags ${tagsProblem(rule.tags)}`;
  if (rule.hours !== undefined && hours().check(rule.hours)) return 'hours need from and to as "HH:MM"';
  if (whole(-1000, 1000)(priority)) return `priority ${whole(-1000, 1000)(priority)}`;
  if (whole(0, 2592000)(cooldown)) return `cooldown (seconds) ${whole(0, 2592000)(cooldown)}`;
  return replyProblem(rule.reply);
}

export function rulesProblem(rules) {
  if (!Array.isArray(rules)) return 'must be a list';
  for (const [i, rule] of rules.entries()) if (ruleProblem(rule)) return `rule ${i + 1}: ${ruleProblem(rule)}`;
  return null;
}

const NAME = /^\p{L}[\p{L}\p{M}\p{N}_]{0,31}$/u;
const nameProblem = (name, taken) => {
  if (typeof name !== 'string' || !NAME.test(name) || name !== name.toLowerCase()) {
    return `"${name}" must be one lowercase word of up to 32 letters, digits and _`;
  }
  return taken.includes(name) ? `"${name}" is already a command` : null;
};

/** `builtIn` lists the names of TeleMate's own commands. */
export const aliasesProblem = (builtIn) => (aliases) => {
  if (!isObject(aliases)) return 'must look like {"brb": "afk"}';
  for (const [alias, target] of Object.entries(aliases)) {
    if (nameProblem(alias, builtIn)) return nameProblem(alias, builtIn);
    if (!builtIn.includes(target)) return `"${alias}" points to "${target}", which is not a command`;
  }
  return null;
};

export const customCommandsProblem = (builtIn) => (commands) => {
  if (!Array.isArray(commands)) return 'must be a list';
  const taken = [...builtIn];
  for (const [i, command] of commands.entries()) {
    const problem = nameProblem(command?.name, taken) ?? replyProblem(command.reply);
    if (problem) return `command ${i + 1}: ${problem}`;
    taken.push(command.name);
  }
  return null;
};
