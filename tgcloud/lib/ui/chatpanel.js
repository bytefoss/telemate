import { getChat, updateChat } from '../core/chats.js';
import { getConnection } from '../core/connections.js';
import { FOREVER, formatDate, formatMoment, now } from '../core/time.js';
import { features } from '../features/index.js';
import { LANGUAGES, t } from '../locales/index.js';
import { allow } from '../commands/people.js';
import { loadSettings, resetSetting, setSetting } from '../settings/index.js';

const button = (chat, text, action) => [{ text, callback_data: `chat:${chat.id}:${action}` }];

/** Text and buttons that control automatic replies for one person. */
export async function chatPanel(ownerId, chat) {
  const settings = await loadSettings(ownerId, chat);
  const { value: enabled, source } = settings.explain('auto_reply.enabled');
  const muted = source === 'chat' && !enabled;
  const paused = chat.pausedUntil > now();
  const until = formatMoment(chat.pausedUntil, settings.get('timezone'));
  const pausedText = chat.pausedUntil === FOREVER ? t('paused_state') : t('paused_state_until', { until });
  const replies = chat.ignored ? t('ignored') : muted ? t('muted') : paused ? pausedText : t(enabled ? 'on' : 'off');
  const alerts = settings.get('urgent.everything');
  const text = t('chat_panel', { name: chat.name, replies, kind: t(chat.known ? 'known' : 'stranger') });
  return {
    text: `${text}\n${t('chat_language', { language: t(`choice.${settings.get('language')}`) })}`,
    reply_markup: {
      inline_keyboard: [paused ? 'resume' : 'pause', muted ? 'unmute' : 'mute', chat.known ? 'unknown' : 'known',
        chat.ignored ? 'unignore' : 'ignore', alerts ? 'alert_off' : 'alert', 'language', 'record', 'features']
        .map((action) => button(chat, t(`button_${action}`), action)),
    },
  };
}

const perChat = (feature) => feature.automatic || feature.perChat;

/** Switches one feature on or off for this person only. */
async function chatFeatures(ownerId, chat) {
  const settings = await loadSettings(ownerId, chat);
  const rows = features.filter(perChat).map(({ id }) => {
    const { value, source } = settings.explain(`${id}.enabled`);
    const state = t(value ? 'on' : 'off');
    const label = source === 'chat' ? state : t('follows_settings', { state });
    return button(chat, `${t(`feature.${id}.name`)}: ${label}`, `f.${id}`);
  });
  return {
    text: t('chat_features', { name: chat.name }),
    reply_markup: { inline_keyboard: [...rows, button(chat, t('button_back'), 'panel')] },
  };
}

/** Same as the general settings -> always on -> always off -> … */
async function cycleFeature(ownerId, chat, id) {
  const name = `${id}.enabled`;
  const { value, source } = (await loadSettings(ownerId, chat)).explain(name);
  if (source !== 'chat') await setSetting({ chatId: chat.id }, name, true);
  else if (value) await setSetting({ chatId: chat.id }, name, false);
  else await resetSetting({ chatId: chat.id }, name);
}

/** Automatic -> each language in turn -> automatic. */
async function nextLanguage(ownerId, chat) {
  const { value, source } = (await loadSettings(ownerId, chat)).explain('language');
  const next = LANGUAGES[source === 'chat' ? LANGUAGES.indexOf(value) + 1 : 0];
  if (next) await setSetting({ chatId: chat.id }, 'language', next);
  else await resetSetting({ chatId: chat.id }, 'language');
}

/** What the owner keeps about this person. */
async function recordPage(ownerId, chat) {
  const settings = await loadSettings(ownerId, chat);
  const day = (ts) => (ts ? formatDate(ts, settings.get('timezone')) : t('not_set'));
  const stages = settings.get('people.stages').map((stage, i) => button(chat, `${stage === chat.stage ? '• ' : ''}${stage}`, `stage.${i}`));
  return {
    text: t('record', {
      name: chat.name, username: chat.username ? `@${chat.username}` : t('not_set'), id: chat.chatId, tags: chat.tags?.join(', ') || t('empty'),
      stage: chat.stage ?? t('not_set'), memo: chat.memo ?? t('empty'), first: day(chat.firstSeenAt), last: day(chat.lastInAt),
    }),
    reply_markup: { inline_keyboard: [...stages, button(chat, t('button_back'), 'panel')] },
  };
}

const MUTE = 'auto_reply.enabled';
const ALERT = 'urgent.everything';
export const actions = {
  panel: () => {},
  features: () => {},
  record: () => {},
  pause: (chat) => updateChat(chat, { pausedUntil: now() + 3600 }),
  resume: (chat) => updateChat(chat, { pausedUntil: 0 }),
  mute: (chat) => setSetting({ chatId: chat.id }, MUTE, false),
  unmute: (chat) => resetSetting({ chatId: chat.id }, MUTE),
  allow,
  ignore: (chat) => updateChat(chat, { ignored: true, filter: null }),
  unignore: (chat) => updateChat(chat, { ignored: false }),
  alert: (chat) => setSetting({ chatId: chat.id }, ALERT, true),
  alert_off: (chat) => resetSetting({ chatId: chat.id }, ALERT),
  language: (chat, ownerId) => nextLanguage(ownerId, chat),
  known: (chat) => updateChat(chat, { known: true }),
  unknown: (chat) => updateChat(chat, { known: false }),
};

/** The page a "chat:<id>:<action>" button leads to, or null when it is not valid for this owner. */
export async function onChatPress(ownerId, data) {
  const [, id, action, featureId, stage] = /^(\d+):(?:(\w+)|f\.(\w+)|stage\.(\d+))$/.exec(data) ?? [];
  const chat = id && (await getChat(Number(id)));
  const connection = chat && (await getConnection(chat.connectionId));
  if (connection?.ownerId !== ownerId) return null;

  if (stage) {
    const name = (await loadSettings(ownerId, chat)).get('people.stages')[stage];
    return name ? recordPage(ownerId, await updateChat(chat, { stage: name })) : null;
  }
  if (featureId) {
    if (!features.some((feature) => perChat(feature) && feature.id === featureId)) return null;
    await cycleFeature(ownerId, chat, featureId);
    return chatFeatures(ownerId, chat);
  }
  if (!Object.hasOwn(actions, action)) return null;
  await actions[action](chat, ownerId);
  if (action === 'record') return recordPage(ownerId, chat);
  return action === 'features' ? chatFeatures(ownerId, chat) : chatPanel(ownerId, await getChat(chat.id));
}
