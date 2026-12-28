import { REGEX_INPUT } from '../core/regex.js';
import { inHours } from '../core/time.js';
import { list, rulesProblem } from '../settings/types.js';
import { normalize } from './normalize.js';

const DEFAULT_COOLDOWN = 60;

const matchers = {
  exact: (text, word) => normalize(text) === normalize(word),
  contains: (text, word) => normalize(text).includes(normalize(word)),
  starts_with: (text, word) => normalize(text).startsWith(normalize(word)),
  regex: (text, source) => new RegExp(source, 'i').test(text.trim().slice(0, REGEX_INPUT)),
};

/** The matching rule with the highest priority; the first one in the list when equal. */
export function findRule(rules, text, { ts, tz, tags }) {
  if (!text?.trim()) return undefined;
  return rules
    .map((rule, i) => ({ ...rule, id: rule.id ?? `n${i}` }))
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    .find((rule) =>
      (!rule.tags?.length || rule.tags.some((tag) => tags?.includes(tag.toLowerCase())))
      && (!rule.hours || inHours(ts, tz, rule.hours)) && rule.words.some((word) => matchers[rule.match](text, word)));
}

export default {
  id: 'keywords',
  automatic: true,
  rights: ['can_reply'],
  settings: {
    rules: list([], rulesProblem),
    added: list([], rulesProblem), // by .filter; apart from "rules" so those in config.js keep working
  },
  plan({ settings, message, chat, ts }) {
    const text = message.text ?? message.caption;
    const rule = findRule([...settings.get('keywords.added'), ...settings.get('keywords.rules')], text, { ts, tz: settings.get('timezone'), tags: chat.tags });
    if (!rule) return null;
    return {
      reply: rule.reply,
      counts: `rule:${rule.words[0].slice(0, 60)}`,
      cooldown: { key: `cooldown:rule:${chat.id}:${rule.id}`, seconds: rule.cooldown ?? DEFAULT_COOLDOWN },
    };
  },
};
