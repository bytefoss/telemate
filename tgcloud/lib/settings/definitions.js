import { regexProblem } from '../core/regex.js';
import { isTimeZone, parseClock } from '../core/time.js';

// Checks return null when the value is fine, or what it should have been.
const flag = (v) => (typeof v === 'boolean' ? null : 'must be true or false');
const oneOf = (...options) => (v) => (options.includes(v) ? null : `must be one of: ${options.join(', ')}`);
const whole = (min, max) => (v) =>
  Number.isInteger(v) && v >= min && v <= max ? null : `must be a whole number from ${min} to ${max}`;
const string = (max) => (v) =>
  typeof v === 'string' && v.trim() && v.length <= max ? null : `must be text of 1-${max} characters`;
const optional = (check) => (v) => (v === null ? null : check(v));

export const MEDIA_TYPES = ['photo', 'video', 'animation', 'audio', 'voice', 'document'];
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isLink = (v) => typeof v === 'string' && /^https?:\/\/[^\s/]+\S*$/i.test(v);

function replyProblem(reply) {
  if (!isObject(reply)) return 'needs a reply';
  const { text, media, buttons } = reply;
  if (text === undefined && media === undefined) return 'reply needs text or media';
  if (text !== undefined && string(4000)(text)) return `reply text ${string(4000)(text)}`;
  if (media !== undefined && !(MEDIA_TYPES.includes(media?.type) && !string(2000)(media.file))) {
    return `reply media needs a file and a type: ${MEDIA_TYPES.join(', ')}`;
  }
  const buttonsOk = buttons === undefined || (Array.isArray(buttons) && buttons.every((row) =>
    Array.isArray(row) && row.length && row.every((b) => !string(64)(b?.text) && isLink(b.url))));
  return buttonsOk ? null : 'buttons must be rows of { text, url } with http or https links';
}

function ruleProblem(rule) {
  if (!isObject(rule)) return 'must be an object';
  const { id, match, words, hours, priority = 0, cooldown = 0 } = rule;
  if (id !== undefined && !/^[\w-]{1,32}$/.test(id)) return 'id may use letters, digits, _ and - (up to 32)';
  const badMatch = oneOf('exact', 'contains', 'starts_with', 'regex')(match);
  if (badMatch) return `match ${badMatch}`;
  if (!Array.isArray(words) || !words.length || words.length > 50 || words.some(string(200))) {
    return 'words must be a list of 1-50 texts';
  }
  if (match === 'regex') {
    for (const source of words) if (regexProblem(source)) return `"${source}" ${regexProblem(source)}`;
  }
  if (hours !== undefined && (parseClock(hours?.from) === null || parseClock(hours?.to) === null)) {
    return 'hours need from and to as "HH:MM"';
  }
  if (whole(-1000, 1000)(priority)) return `priority ${whole(-1000, 1000)(priority)}`;
  if (whole(0, 2592000)(cooldown)) return `cooldown (seconds) ${whole(0, 2592000)(cooldown)}`;
  return replyProblem(rule.reply);
}

function rulesProblem(rules) {
  if (!Array.isArray(rules)) return 'must be a list';
  for (const [i, rule] of rules.entries()) if (ruleProblem(rule)) return `rule ${i + 1}: ${ruleProblem(rule)}`;
  return null;
}

/** Every setting: its built-in default, its check, and the values a mode presets. */
export const definitions = {
  mode: { default: 'personal', check: oneOf('personal', 'creator', 'business') },
  owner_name: { default: null, check: optional(string(64)) },
  business_name: { default: null, check: optional(string(64)) },
  timezone: { default: 'Asia/Kolkata', check: (v) => (isTimeZone(v) ? null : 'must be a name such as "Asia/Kolkata"') },
  command_prefix: { default: '.', check: (v) => (/^[^\s\w/]{1,3}$/.test(v) ? null : 'must be 1-3 symbols, not "/"') },

  'auto_reply.enabled': { default: true, check: flag },
  'auto_reply.known': { default: false, check: flag, modes: { business: true } },
  'auto_reply.max_per_hour': { default: 20, check: whole(1, 60) },

  'welcome.enabled': { default: true, check: flag },
  'welcome.audience': {
    default: 'strangers', check: oneOf('strangers', 'new_chats'),
    modes: { creator: 'new_chats', business: 'new_chats' },
  },
  'welcome.text': { default: null, check: optional(string(4000)) },

  'away.enabled': { default: true, check: flag },
  'away.text': { default: null, check: optional(string(4000)) },
  'away.cooldown_minutes': { default: 360, check: whole(1, 43200) },

  'keywords.enabled': { default: true, check: flag },
  'keywords.rules': { default: [], check: rulesProblem },

  'owner_pause.minutes': { default: 30, check: whole(0, 43200) },
};
