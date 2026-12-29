// Writes the tables of settings and commands into .settings/, from the bot's own definitions.
// Run `npm run settings` in this folder after changing a setting or command, and commit the result.
import { mkdirSync, writeFileSync } from 'node:fs';
import { commands } from '../../tgcloud/lib/commands/index.js';
import { features } from '../../tgcloud/lib/features/index.js';
import { t } from '../../tgcloud/lib/locales/index.js';
import { BOT_COMMANDS, definitions, groups } from '../../tgcloud/lib/settings/definitions.js';
import { formatValue, settingLabel } from '../../tgcloud/lib/ui/format.js';

const out = new URL('../.settings/', import.meta.url);
mkdirSync(out, { recursive: true });
const MODES = ['personal', 'creator', 'business'];
const safe = (text) => String(text).replace(/\|/g, '\\|').replace(/</g, '&lt;').replace(/\n+/g, ' ');

function show(name, value) {
  const { type, template } = definitions[name];
  if (value === null && template) return 'Built-in text';
  if (value === null) return type === 'hours' ? 'Any time' : 'Not set';
  if (name === 'away.statuses') return Object.entries(value).map(([key, time]) => `${key} ${time}`).join(', ');
  if (name === 'commands.aliases') return Object.entries(value).map(([key, command]) => `${key} for ${command}`).join(', ');
  if (type === 'list' || type === 'modes') return value.length ? value.map((entry) => entry.title).join(', ') : 'None';
  const text = formatValue(name, value);
  return type === 'words' && !value.length ? 'None' : text[0].toUpperCase() + text.slice(1);
}
function initial(name) {
  const { default: fallback, modes = {} } = definitions[name];
  const values = MODES.map((mode) => safe(show(name, modes[mode] ?? fallback)));
  if (new Set(values).size === 1) return values[0];
  return MODES.map((mode, i) => `${t(`choice.${mode}`)}: ${values[i]}`).join('<br>');
}
const choices = ({ type, options, min, max }) => ({
  flag: 'On or off', choice: options?.map((option) => t(`choice.${option}`)).join(', '), number: `${min} to ${max}`,
  words: 'Words, separated by commas', hours: 'Such as 09:00-18:00', chat: 'A chat, with `/log`', photos: 'Photos, with `/profilephoto`',
  modes: 'With `/mode save`', list: 'A list', text: 'Text',
}[type]);
const table = (names) => `${['| Setting | Starts as | You can set | Name in config.js |', '|---|---|---|---|',
  ...names.map((name) => `| ${settingLabel(name, { short: true })} | ${initial(name)} | ${choices(definitions[name])} | \`${name}\` |`)].join('\n')}\n`;

for (const { id, settingNames } of features) writeFileSync(new URL(`${id}.md`, out), table(settingNames));
for (const [id, names] of Object.entries(groups)) writeFileSync(new URL(`group-${id}.md`, out), table(names));

const PLACES = { bot: 'Bot chat', chat: 'Chats' };
function commandRow({ name, where }) {
  const sign = where === 'bot' ? '/' : '.';
  const example = t(`example.${name}`);
  // "(as a reply …)" explains how to use it and is not part of what you type.
  const [, typed, note] = /^(.*?)\s*(\(.*\))?$/.exec(example);
  const code = safe(`${sign}${name} ${typed}`.trim());
  return `| \`${sign}${name}\` | ${safe(t(`command.${name}`))} | \`${code}\`${note ? ` ${note}` : ''} | ${PLACES[where] ?? 'Both'} |`;
}
const commandTable = (list) => `${['| Command | What it does | Example | Works in |', '|---|---|---|---|', ...list.map(commandRow)].join('\n')}\n`;
const owned = features.filter((feature) => feature.commands).map((feature) => [t(`feature.${feature.id}.name`), commands.filter(({ name }) => feature.commands.includes(name))]);
const rest = commands.filter(({ name }) => BOT_COMMANDS.includes(name) && !owned.some(([, list]) => list.some((command) => command.name === name)));
writeFileSync(new URL('commands.md', out), [['Always available', rest], ...owned].map(([title, list]) => `## ${title}\n\n${commandTable(list)}`).join('\n'));
