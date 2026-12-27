import { api } from 'sdk';
import { findChat } from '../core/chats.js';
import { activeConnection } from '../core/connections.js';
import { hasOwner, isOwner } from '../core/owner.js';
import { clearState, getState, setState } from '../core/state.js';
import { formatMoment, formatTime, now, parseDuration } from '../core/time.js';
import { t } from '../locales/index.js';
import { configProblems, loadSettings } from '../settings/index.js';
import { chatPanel } from './chatpanel.js';

const problemsText = () => {
  const problems = configProblems();
  return problems.length ? `\n\n${t('status_problems', { problems: problems.map((p) => `- ${p}`).join('\n') })}` : '';
};

async function status(ownerId) {
  const connection = await activeConnection(ownerId);
  const settings = await loadSettings(ownerId);
  const { pause, away } = await getState(ownerId);
  const timezone = settings.get('timezone');
  const until = (state) => t('paused_state_until', { until: formatMoment(state.until, timezone) });
  const allowed = connection?.rights.can_reply ? 'status_connected' : 'status_no_right';
  return t('status', {
    connection: t(connection ? allowed : 'status_disconnected'),
    replies: pause ? (pause.until ? until(pause) : t('paused_state')) : t(settings.get('auto_reply.enabled') ? 'on' : 'off'),
    away: t(away ? 'on' : 'off'),
    mode: settings.get('mode'),
    time: formatTime(now(), timezone),
    timezone,
  }) + problemsText();
}

const commands = {
  async start(ownerId, args) {
    const chatId = /^bizChat(\d+)$/.exec(args)?.[1]; // sent by Telegram's "Manage Bot" button
    if (!chatId) return { text: `${t('start')}\n\n${await status(ownerId)}\n\n${t('help')}` };
    const connection = await activeConnection(ownerId);
    const chat = connection && (await findChat(connection.id, Number(chatId)));
    return chat ? chatPanel(ownerId, chat) : { text: t('chat_unknown') };
  },
  help: () => ({ text: t('help') }),
  status: async (ownerId) => ({ text: await status(ownerId) }),

  async pause(ownerId, args) {
    const seconds = parseDuration(args);
    if (args && !seconds) return { text: t('bad_duration') };
    const until = seconds && now() + seconds;
    await setState('pause', ownerId, { until });
    return { text: until ? t('paused_until', { until: await localTime(ownerId, until) }) : t('paused') };
  },
  async resume(ownerId) {
    await clearState('pause', ownerId);
    return { text: t('resumed') };
  },

  async away(ownerId, args) {
    const [first, ...rest] = args.split(/\s+/);
    const seconds = parseDuration(first);
    const until = seconds && now() + seconds;
    const reason = (seconds ? rest.join(' ') : args).slice(0, 200);
    await setState('away', ownerId, { since: now(), until, reason });
    return { text: until ? t('away_on_until', { until: await localTime(ownerId, until) }) : t('away_on') };
  },
  async back(ownerId) {
    await clearState('away', ownerId);
    return { text: t('away_off') };
  },
};

const localTime = async (ownerId, ts) => formatMoment(ts, (await loadSettings(ownerId)).get('timezone'));

export async function onBotMessage({ chat, from, text }) {
  if (chat.type !== 'private') return;
  if (!hasOwner()) {
    await api.sendMessage({ chat_id: chat.id, text: t('no_owner', { id: from.id }) });
    return;
  }
  if (!isOwner(from.id)) return;
  const [, name, args = ''] = /^\/(\w+)(?:@\w+)?(?:\s+([\s\S]*))?$/.exec(text?.trim() ?? '') ?? [];
  const command = Object.hasOwn(commands, name ?? '') ? commands[name] : commands.help;
  await api.sendMessage({ chat_id: chat.id, ...(await command(from.id, args.trim())) });
}
