import { isTimeZone } from '../core/time.js';
import { features } from '../features/index.js';
import { LANGUAGES } from '../locales/index.js';
import {
  aliasesProblem, choice, customCommandsProblem, customText, flag, list, number, optionalText,
} from './types.js';

// Commands that only exist in the bot chat. The others are listed by their feature.
export const BOT_COMMANDS = ['start', 'status', 'settings', 'mode', 'features', 'hours', 'rules', 'faq', 'ai', 'log', 'key', 'cancel'];
const builtIn = [...BOT_COMMANDS, ...features.flatMap((feature) => feature.commands ?? [])];

const general = {
  mode: choice(['personal', 'creator', 'business'], 'personal'),
  owner_name: optionalText(64),
  business_name: optionalText(64),
  language: choice(['auto', ...LANGUAGES], 'auto'),
  timezone: customText('Asia/Kolkata', (v) => (isTimeZone(v) ? null : 'must be a name such as "Asia/Kolkata"')),
};
const replies = {
  'auto_reply.enabled': flag(true),
  'auto_reply.known': flag(false, { modes: { business: true } }),
  'auto_reply.max_per_hour': number(1, 60, 20),
  'owner_pause.minutes': number(0, 43200, 30),
};
const commands = {
  command_prefix: customText('.', (v) => (/^[^\s\p{L}\p{N}_/]{1,3}$/u.test(v) ? null : 'must be 1-3 symbols, not "/"')),
  'commands.result': choice(['edit', 'delete', 'private'], 'edit'),
  'commands.aliases': list({ away: 'afk' }, aliasesProblem(builtIn)),
  'commands.custom': list([], customCommandsProblem(builtIn)),
};

/** Every setting by name: its built-in default, its check and the values a mode presets. */
export const definitions = {
  ...general, ...replies, ...commands, ...Object.assign({}, ...features.map((feature) => feature.settings)),
};

/** Settings that belong to no feature, as shown in the /settings menu. */
export const groups = {
  general: Object.keys(general), replies: Object.keys(replies), commands: Object.keys(commands),
};
