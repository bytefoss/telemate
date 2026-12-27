import { api, BotApiError } from 'sdk';
import { getChat, updateChat } from '../core/chats.js';
import { getConnection } from '../core/connections.js';
import { isOwner } from '../core/owner.js';
import { formatMoment, now } from '../core/time.js';
import { t } from '../locales/index.js';
import { loadSettings, resetSetting, setSetting } from '../settings/index.js';

/** Text and buttons that control automatic replies for one person. */
export async function chatPanel(ownerId, chat) {
  const settings = await loadSettings(ownerId, chat);
  const { value: enabled, source } = settings.explain('auto_reply.enabled');
  const muted = source === 'chat' && !enabled;
  const paused = chat.pausedUntil > now();
  const until = formatMoment(chat.pausedUntil, settings.get('timezone'));
  const replies = muted ? t('muted') : paused ? t('paused_state_until', { until }) : t(enabled ? 'on' : 'off');
  const button = (action) => [{ text: t(`button_${action}`), callback_data: `chat:${chat.id}:${action}` }];
  return {
    text: t('chat_panel', { name: chat.name, replies, kind: t(chat.known ? 'known' : 'stranger') }),
    reply_markup: {
      inline_keyboard: [
        button(paused ? 'resume' : 'pause'),
        button(muted ? 'unmute' : 'mute'),
        button(chat.known ? 'unknown' : 'known'),
      ],
    },
  };
}

const MUTE = 'auto_reply.enabled';
const actions = {
  pause: (chat) => updateChat(chat, { pausedUntil: now() + 3600 }),
  resume: (chat) => updateChat(chat, { pausedUntil: 0 }),
  mute: (chat) => setSetting({ chatId: chat.id }, MUTE, false),
  unmute: (chat) => resetSetting({ chatId: chat.id }, MUTE),
  known: (chat) => updateChat(chat, { known: true }),
  unknown: (chat) => updateChat(chat, { known: false }),
};

async function press({ data, from, message }) {
  const [, id, action] = /^chat:(\d+):(\w+)$/.exec(data ?? '') ?? [];
  if (!isOwner(from.id) || !message || !Object.hasOwn(actions, action ?? '')) return;
  const chat = await getChat(Number(id));
  const connection = chat && (await getConnection(chat.connectionId));
  if (connection?.ownerId !== from.id) return;

  await actions[action](chat);
  const panel = await chatPanel(from.id, await getChat(chat.id));
  try {
    await api.editMessageText({ chat_id: message.chat.id, message_id: message.message_id, ...panel });
  } catch (error) {
    // 400: the panel already looks like this (a double tap) or is too old to edit.
    if (!(error instanceof BotApiError && error.code === 400)) throw error;
  }
}

export async function onCallback(query) {
  // Answered first, so the button never keeps spinning when something below fails.
  await api.answerCallbackQuery({ callback_query_id: query.id });
  await press(query);
}
