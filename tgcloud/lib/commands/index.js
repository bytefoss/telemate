import { features, findFeature } from '../features/index.js';
import { t } from '../locales/index.js';
import { BOT_COMMANDS } from '../settings/definitions.js';
import { accountCommands } from './account.js';
import { aiCommands } from './ai.js';
import { delnote, filter, filters, get, notes, save, stop } from './answers.js';
import { afk, back, help, pause, resume, status } from './control.js';
import { information, tl } from './information.js';
import { cancel, exportMenu, faq, featuresMenu, hours, key, log, mode, rules, settingsMenu, start, stats } from './menus.js';
import { button, del, games, location, poll, purge, purgeme, schedule, sdm, sed } from './messages.js';
import { privacy } from './privacy.js';
import { book, bookings, catalogue, followup, form, forms, memo, orders, people, stage, tag } from './work.js';
import { approve, disapprove, history, id, ignore, json, mute, tapprove, whois } from './people.js';

/*
 * A command is { name, run, … }. Its texts are command.<name> and example.<name>.
 *   where     'bot' or 'chat' when it only works in the private bot chat or a connected chat
 *   target    'required' or 'optional': from the bot chat it takes "@username" first and then
 *             acts on that person's chat
 *   quiet     the result never appears in a connected chat, only in the bot chat
 *   sends     its purpose is to send something, so the "private" result style does not apply
 *   slow      asks another service, so it runs in a task
 *   requires  hidden until the owner stored the key of this service; 'ai' is the chosen AI
 *   menu      menu(context) is shown in the bot chat when nothing follows the command
 *   run       gets { where, ownerId, connection, chat, settings, args, input, replied, message, usage }
 *             and returns { text, entities?, reply_markup?, private?, deleteAfter? }, { reply, after? },
 *             { request } or, for a mistake, { error }. `chat` is null in the bot chat without
 *             a person, where `connection` may be null too. `input` is args or the text replied to.
 *             `after` are changes to the chat once the reply was sent.
 */
export const commands = [
  help, afk, back, pause, resume, status, start, settingsMenu, mode, featuresMenu, hours, rules, faq, log, stats, exportMenu, key, cancel,
  approve, tapprove, disapprove, mute, ignore, save, get, notes, delnote, filter, filters, stop,
  people, tag, memo, stage, orders, catalogue, bookings, book, forms, form, followup,
  schedule, sdm, del, purge, purgeme, sed, poll, button, location, ...games, tl, ...aiCommands,
  ...information, id, whois, json, history, ...accountCommands, privacy,
];

/** ".afk lunch" -> { word: 'afk', args: 'lunch' }, or null when it does not look like a command. */
export function parseCommand(text, prefix) {
  if (!text?.startsWith(prefix)) return null;
  const match = /^(\p{L}[\p{L}\p{M}\p{N}_]*)(?:@\w+)?(?:\s+([\s\S]*))?$/u.exec(text.slice(prefix.length).trimEnd());
  return match && { word: match[1].toLowerCase(), args: (match[2] ?? '').trim() };
}

const customCommands = (settings) => settings.get('commands.custom')
  .map(({ name, reply }) => ({ name, custom: true, target: 'required', sends: true, run: () => ({ reply }) }));

/** Commands the owner can use in `where`: 'chat' or 'bot'. `keys` names the services with a stored key. */
export function availableCommands(settings, where, keys = []) {
  return [...commands, ...customCommands(settings)].filter((command) => {
    if (command.where && command.where !== where) return false;
    if (where === 'bot' && BOT_COMMANDS.includes(command.name)) return true;
    const service = command.requires === 'ai' ? settings.get('ai.provider') : command.requires;
    if (service && !keys.includes(service)) return false;
    const feature = features.find((f) => f.commands?.includes(command.name)) ?? findFeature('messaging');
    // "Commands in chats" is only about chats. The other features switch their commands off everywhere.
    return (where === 'bot' && feature.id === 'messaging') || settings.get(`${feature.id}.enabled`);
  });
}

/** Why a command that exists cannot be used in the bot chat, or null when there is no such command. */
export function whyUnavailable(word, settings) {
  const name = settings.get('commands.aliases')[word] ?? word;
  const command = commands.find((c) => c.name === name);
  if (!command) return null;
  if (command.where === 'chat') return t('command_chat_only', { command: `${settings.get('command_prefix')}${name}` });
  const feature = features.find((f) => f.commands?.includes(name));
  if (feature && !settings.get(`${feature.id}.enabled`)) return t('command_off', { feature: t(`feature.${feature.id}.name`) });
  return t('ai_key_missing', { service: command.requires === 'ai' ? settings.get('ai.provider') : command.requires });
}

export function findCommand(word, settings, where, keys) {
  const aliases = settings.get('commands.aliases');
  const name = Object.hasOwn(aliases, word) ? aliases[word] : word;
  return availableCommands(settings, where, keys).find((command) => command.name === name);
}
