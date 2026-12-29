import { isTimeZone } from '../core/time.js';
import { features } from '../features/index.js';
import { LANGUAGES } from '../locales/index.js';
import { fitsMode, modeProblem, MODES, ownModesProblem } from './ownmodes.js';
import {
  aliasesProblem, choice, customCommandsProblem, customText, flag, list, number, optionalText,
} from './types.js';

// Commands that always work in the bot chat. The others are listed by their feature.
export const BOT_COMMANDS = [
  'start',
  'status',
  'settings',
  'mode',
  'features',
  'hours',
  'rules',
  'faq',
  'ai',
  'log',
  'stats',
  'export',
  'key',
  'cancel',
  'privacy',
  'revert',
];
const featureCommands = features.flatMap((feature) => feature.commands ?? []);
const builtIn = [...BOT_COMMANDS, ...featureCommands];

const general = {
  mode: { ...choice(MODES, 'personal'), check: modeProblem },
  'modes.custom': { type: 'modes', default: [], check: (value) => ownModesProblem(value, definitions) },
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

const prefixProblem = (v) => (/^[^\s\p{L}\p{N}_/]{1,3}$/u.test(v) ? null : 'must be 1-3 symbols, not "/"');
const commands = {
  command_prefix: customText('.', prefixProblem),
  'commands.result': choice(['edit', 'delete', 'private'], 'edit'),
  'commands.aliases': list({ away: 'afk' }, aliasesProblem(builtIn)),
  'commands.custom': list([], customCommandsProblem(builtIn)),
};

const featureSettings = Object.assign({}, ...features.map((feature) => feature.settings));

/** Every setting by name: its built-in default, its check and the values a mode presets. */
export const definitions = { ...general, ...replies, ...commands, ...featureSettings };

/** Whether a mode may set this setting. */
export function inModes(name) {
  return Object.hasOwn(definitions, name) && fitsMode(name);
}

/** Settings with a page of their own, so they cannot be typed or set directly. */
export function isManaged(name) {
  const { type } = definitions[name];
  return ['chat', 'modes', 'photos'].includes(type);
}

/** Settings that belong to no feature, as shown in the /settings menu. */
export const groups = {
  general: Object.keys(general),
  replies: Object.keys(replies),
  commands: Object.keys(commands),
};
