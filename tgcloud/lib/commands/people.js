import { updateChat } from '../core/chats.js';
import { findNames, forgetNames } from '../core/messages.js';
import { FOREVER, formatDate, formatMoment, now, parseDuration } from '../core/time.js';
import { t } from '../locales/index.js';
import { resetSetting, setSetting } from '../settings/index.js';

const person = { target: 'required', quiet: true };

export const allow = (chat) => updateChat(chat, { approvedUntil: FOREVER, filter: null, ignored: false });

export const approve = {
  ...person, name: 'approve',
  async run({ chat }) {
    await allow(chat);
    return { text: t('approved', { name: chat.name }) };
  },
};
export const tapprove = {
  ...person, name: 'tapprove',
  async run({ chat, args, settings }) {
    const seconds = parseDuration(args);
    if (!seconds) return { error: t('bad_duration') };
    const until = now() + seconds;
    await updateChat(chat, { approvedUntil: until, filter: null, ignored: false });
    return { text: t('approved_until', { name: chat.name, until: formatMoment(until, settings.get('timezone')) }) };
  },
};
export const disapprove = {
  ...person, name: 'disapprove',
  async run({ chat }) {
    await updateChat(chat, { approvedUntil: 0, filter: null, known: false });
    return { text: t('disapproved', { name: chat.name }) };
  },
};
export const mute = {
  ...person, name: 'mute',
  async run({ chat, args }) {
    const off = args.toLowerCase() === 'off';
    if (off) await resetSetting({ chatId: chat.id }, 'auto_reply.enabled');
    else await setSetting({ chatId: chat.id }, 'auto_reply.enabled', false);
    return { text: t(off ? 'unmuted' : 'now_muted', { name: chat.name }) };
  },
};
export const ignore = {
  ...person, name: 'ignore',
  async run({ chat, args }) {
    const off = args.toLowerCase() === 'off';
    await updateChat(chat, { ignored: !off });
    return { text: t(off ? 'unignored' : 'now_ignored', { name: chat.name }) };
  },
};

export const id = {
  ...person, name: 'id',
  run: ({ chat, replied }) => ({
    text: [t('id_person', { id: chat.chatId }), replied && t('id_message', { id: replied.message_id })].filter(Boolean).join('\n'),
  }),
};
export const whois = {
  ...person, name: 'whois',
  run: ({ chat, settings }) => ({
    text: t('whois', {
      name: chat.name, username: chat.username ? `@${chat.username}` : t('not_set'), id: chat.chatId,
      language: chat.languageCode ?? t('not_set'), since: formatDate(chat.firstSeenAt, settings.get('timezone')),
      kind: t(chat.known ? 'known' : 'stranger'),
    }),
  }),
};
export const json = {
  name: 'json', where: 'chat', quiet: true,
  run: ({ replied, message }) => {
    const text = JSON.stringify(replied ?? message, null, 1);
    return { text: text.length > 4000 ? `${text.slice(0, 4000)}\n…` : text };
  },
};
export const history = {
  ...person, name: 'history',
  async run({ chat, args, settings }) {
    if (args.toLowerCase() === 'clear') {
      await forgetNames(chat);
      return { text: t('history_cleared', { name: chat.name }) };
    }
    const names = await findNames(chat);
    if (!names.length) return { text: t('history_empty', { name: chat.name }) };
    const line = (row) => `${formatDate(row.replacedAt, settings.get('timezone'))}: ${row.name}${row.username ? ` (@${row.username})` : ''}`;
    return { text: `${t('history', { name: chat.name })}\n${names.map(line).join('\n')}` };
  },
};
