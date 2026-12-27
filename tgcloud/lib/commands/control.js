import { updateChat } from '../core/chats.js';
import { clearState, getState, readState, setState } from '../core/state.js';
import { FOREVER, formatMoment, formatTime, now, parseDuration, parseUntil } from '../core/time.js';
import { t } from '../locales/index.js';
import { configProblems } from '../settings/index.js';
import { availableCommands, findCommand } from './index.js';

const moment = (ts, settings) => formatMoment(ts, settings.get('timezone'));

export const help = {
  name: 'help',
  quiet: true,
  run({ where, settings, args }) {
    const prefix = where === 'chat' ? settings.get('command_prefix') : '/';
    const line = ({ name, custom }) => {
      const example = custom ? '' : t(`example.${name}`);
      return `${prefix}${name}${example && ` ${example}`} - ${t(custom ? 'command_custom' : `command.${name}`)}`;
    };
    const one = args && findCommand(args.toLowerCase().replace(prefix, ''), settings, where);
    if (one) return { text: line(one) };
    const lines = availableCommands(settings, where).map(line).join('\n');
    return { text: `${lines}\n\n${t(where === 'chat' ? 'help_chat' : 'help_bot')}` };
  },
};

export const afk = {
  name: 'afk',
  async run({ where, ownerId, settings, args }) {
    const { reason, until } = parseUntil(args.slice(0, 200), now(), settings.get('timezone'));
    await setState('away', ownerId, { since: now(), until, reason });
    const vars = { reason, until: until && moment(until, settings) };
    if (where === 'bot') return { text: t(until ? 'away_on_until' : 'away_on', vars) };
    const lines = [t('afk_public'), reason && t('away_reason', vars), until && t('away_until', { back_at: vars.until })];
    return { text: lines.filter(Boolean).join('\n') };
  },
};

export const back = {
  name: 'back',
  async run({ where, ownerId }) {
    await clearState('away', ownerId);
    return { text: t(where === 'bot' ? 'away_off' : 'back_public') };
  },
};

// In a connected chat these two control that chat; in the bot chat they control everything.
export const pause = {
  name: 'pause',
  quiet: true,
  async run({ ownerId, chat, settings, args }) {
    const seconds = parseDuration(args);
    if (args && !seconds) return { error: t('bad_duration') };
    const until = seconds && now() + seconds;
    const vars = { name: chat?.name, until: until && moment(until, settings) };
    if (chat) await updateChat(chat, { pausedUntil: until ?? FOREVER });
    else await setState('pause', ownerId, { until });
    return { text: t(`${chat ? 'chat_paused' : 'paused'}${until ? '_until' : ''}`, vars) };
  },
};

export const resume = {
  name: 'resume',
  quiet: true,
  async run({ ownerId, chat }) {
    if (!chat) {
      await clearState('pause', ownerId);
      return { text: t('resumed') };
    }
    await updateChat(chat, { pausedUntil: 0 });
    const everything = await readState('pause', ownerId);
    return { text: t(everything ? 'chat_resumed_but_paused' : 'chat_resumed', { name: chat.name }) };
  },
};

export const status = {
  name: 'status',
  where: 'bot',
  async run({ ownerId, connection, settings }) {
    const state = await getState(ownerId);
    const describe = ({ until }) => (until ? t('paused_state_until', { until: moment(until, settings) }) : t('paused_state'));
    const allowed = connection?.rights.can_reply ? 'status_connected' : 'status_no_right';
    const text = t('status', {
      connection: t(connection ? allowed : 'status_disconnected'),
      replies: state.pause ? describe(state.pause) : t(settings.get('auto_reply.enabled') ? 'on' : 'off'),
      away: t(state.away ? 'on' : 'off'),
      mode: t(`choice.${settings.get('mode')}`),
      time: formatTime(now(), settings.get('timezone')),
      timezone: settings.get('timezone'),
    });
    const problems = configProblems().map((problem) => `- ${problem}`).join('\n');
    return { text: problems ? `${text}\n\n${t('status_problems', { problems })}` : text };
  },
};
