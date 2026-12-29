import { t } from '../locales/index.js';
import { fillText, isRich, ordinary, plain } from './rich.js';
import { formatDate, formatMoment, formatTime, now } from './time.js';

const LIMIT = { text: 4096, caption: 1024 };
// How a rich message shows a file, and what InputRichMessageMedia calls it.
const EMBED = {
  photo: ['photo', '<img src="tg://photo?id=file">'],
  video: ['video', '<video src="tg://video?id=file"></video>'],
  animation: ['animation', '<video src="tg://video?id=file"></video>'],
  audio: ['audio', '<audio src="tg://audio?id=file"></audio>'],
  voice: ['voice_note', '<audio src="tg://audio?id=file"></audio>'],
  document: ['document', '<tg-document src="tg://document?id=file"></tg-document>'],
};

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

/** Made-up values, to show the owner what a text looks like. */
export const sampleVariables = (connection, settings) => variables({
  connection: connection ?? { ownerName: t('sample_owner') }, settings,
  message: { chat: { first_name: t('sample_name') } },
  state: { away: { until: now() + 3600, reason: t('sample_reason') } },
});

/**
 * Turns a reply ({ text, media, buttons }) into a Bot API method and its parameters. A formatted
 * text becomes a rich message only when an ordinary one cannot show it, because Telegram takes
 * those only from accounts with Premium. `fallback` is the next simpler request to try, and
 * `said` the text without formatting.
 */
export function toRequest({ text, media, buttons, entities }, vars) {
  if (isRich(text)) {
    const [type, embed] = media ? EMBED[media.type] : [];
    const { html } = fillText(text, vars);
    const said = plain({ html });
    const bare = { ...toRequest({ text: said, media, buttons }, {}), said };
    const simple = ordinary(html);
    const field = media ? 'caption' : 'text';
    const fits = said.length <= LIMIT[field] && !simple.empty;
    const rows = [...simple.buttons, ...(buttons ?? [])];
    const easy = fits ? {
      method: bare.method, said, fallback: bare,
      params: { ...bare.params, [field]: simple.html, parse_mode: 'HTML', ...(rows.length && { reply_markup: { inline_keyboard: rows } }) },
    } : bare;
    if (fits && simple.same) return easy;
    return {
      method: 'sendRichMessage',
      params: {
        rich_message: media ? { html: embed + html, media: [{ id: 'file', media: { type, media: media.file } }] } : { html },
        ...(buttons && { reply_markup: { inline_keyboard: buttons } }),
      },
      said,
      fallback: easy,
    };
  }
  const field = media ? 'caption' : 'text';
  const params = {};
  if (media) params[media.type] = media.file;
  if (text) params[field] = fillText(text, vars).slice(0, LIMIT[field]);
  if (entities) params.entities = entities;
  if (buttons) params.reply_markup = { inline_keyboard: buttons };
  const method = media ? `send${media.type[0].toUpperCase()}${media.type.slice(1)}` : 'sendMessage';
  return { method, params };
}
