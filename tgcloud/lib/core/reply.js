import { formatDate, formatMoment, formatTime, now } from './time.js';
import { fill } from '../locales/index.js';

const LIMIT = { text: 4096, caption: 1024 };

export function variables({ connection, message, settings, state }) {
  const timezone = settings.get('timezone');
  return {
    first_name: message.chat.first_name ?? '', // the other person, also when the owner wrote
    owner_name: settings.get('owner_name') ?? connection.ownerName,
    business_name: settings.get('business_name') ?? '',
    date: formatDate(now(), timezone),
    time: formatTime(now(), timezone),
    hours: settings.get('hours.week') ?? '',
    back_at: state.away?.until ? formatMoment(state.away.until, timezone) : '',
    reason: state.away?.reason ?? '',
  };
}

/** Turns a reply ({ text, media, buttons }) into a Bot API method and its parameters. */
export function toRequest({ text, media, buttons, entities }, vars) {
  const field = media ? 'caption' : 'text';
  const params = {};
  if (media) params[media.type] = media.file;
  if (text) params[field] = fill(text, vars).slice(0, LIMIT[field]);
  if (entities) params.entities = entities;
  if (buttons) params.reply_markup = { inline_keyboard: buttons };
  const method = media ? `send${media.type[0].toUpperCase()}${media.type.slice(1)}` : 'sendMessage';
  return { method, params };
}
