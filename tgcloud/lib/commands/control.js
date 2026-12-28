import { readAway, startAway } from '../core/away.js';
import { updateChat } from '../core/chats.js';
import { clearState, getState, readState, setState } from '../core/state.js';
import { FOREVER, formatMoment, formatTime, now, parseDuration } from '../core/time.js';
import { languageOf, t } from '../locales/index.js';
import { secretNames } from '../services/secrets.js';
import { configProblems } from '../settings/index.js';
import { button, page } from '../ui/format.js';
import { availableCommands, findCommand } from './index.js';

const moment = (ts, settings) => formatMoment(ts, settings.get('timezone'));

export const help = {
  name: 'help',
  quiet: true,
  async run({ where, ownerId, settings, args }) {
    const keys = await secretNames(ownerId);
    const prefix = where === 'chat' ? settings.get('command_prefix') : '/';
    const line = ({ name, custom }, withExample = true) => {
      const example = custom || !withExample ? '' : t(`example.${name}`);
      return `${prefix}${name}${example && ` ${example}`} - ${t(custom ? 'command_custom' : `command.${name}`)}`;
    };
    const one = args && findCommand(args.toLowerCase().replace(prefix, ''), settings, where, keys);
    if (one) return { text: line(one) };
    const list = availableCommands(settings, where, keys);
    const note = t(where === 'chat' ? 'help_chat' : 'help_bot');
    const full = [...list.map((command) => line(command)), '', note].join('\n');
    // Too long for one message: without examples, which "help <command>" still shows.
    return { text: full.length <= 4096 ? full : [...list.map((command) => line(command, false)), '', t('help_example'), note].join('\n') };
  },
};

export const afk = {
  name: 'afk',
  async run({ where, ownerId, chat, settings, args }) {
    const confirmation = await startAway(ownerId, settings, args);
    if (where === 'bot') {
      if (args) return { text: confirmation };
      return page(`${confirmation}\n\n${t('away_quick')}`, Object.keys(settings.get('away.statuses')).map((name, i) => [button(name, `away:${i}`)]));
    }
    const { reason, until } = readAway(args, settings);
    const lang = languageOf(settings, chat);
    const back_at = until && moment(until, settings);
    const lines = [t('afk_public', {}, lang), reason && t('away_reason', { reason }, lang), until && t('away_until', { back_at }, lang)];
    return { text: lines.filter(Boolean).join('\n') };
  },
};

export const back = {
  name: 'back',
  async run({ where, ownerId, chat, settings }) {
    await clearState('away', ownerId);
    return { text: where === 'bot' ? t('away_off') : t('back_public', {}, languageOf(settings, chat)) };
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
