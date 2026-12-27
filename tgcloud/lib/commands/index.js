import { featureOf, features } from '../features/index.js';
import { afk, back, help, pause, resume, status } from './control.js';
import { cancel, featuresMenu, mode, settingsMenu, start } from './menus.js';

/*
 * A command is { name, where, quiet, run }. Its texts are command.<name> and example.<name>.
 *   where  'bot' when it only works in the private bot chat
 *   quiet  the result never appears in a connected chat, only in the bot chat
 *   run    gets { where, ownerId, connection, chat, settings, args } and returns
 *          { text, reply_markup? }, { reply } or, for a mistake, { error }.
 *          `chat` is null in the bot chat; `connection` may be.
 */
export const commands = [help, afk, back, pause, resume, status, start, settingsMenu, mode, featuresMenu, cancel];

/** ".afk lunch" -> { word: 'afk', args: 'lunch' }, or null when it does not look like a command. */
export function parseCommand(text, prefix) {
  if (!text?.startsWith(prefix)) return null;
  const match = /^(\p{L}[\p{L}\p{M}\p{N}_]*)(?:@\w+)?(?:\s+([\s\S]*))?$/u.exec(text.slice(prefix.length).trimEnd());
  return match && { word: match[1].toLowerCase(), args: (match[2] ?? '').trim() };
}

const customCommands = (settings) => settings.get('commands.custom')
  .map(({ name, reply }) => ({ name, custom: true, run: () => ({ reply }) }));

/** Commands the owner can use in `where`: 'chat' or 'bot'. */
export function availableCommands(settings, where) {
  const all = [...commands, ...customCommands(settings)];
  if (where === 'bot') return all;
  return all.filter((command) => {
    const feature = features.find((f) => f.commands?.includes(command.name)) ?? featureOf('messaging.enabled');
    return command.where !== 'bot' && settings.get(`${feature.id}.enabled`);
  });
}

export function findCommand(word, settings, where) {
  const aliases = settings.get('commands.aliases');
  const name = Object.hasOwn(aliases, word) ? aliases[word] : word;
  return availableCommands(settings, where).find((command) => command.name === name);
}
