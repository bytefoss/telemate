import { api } from 'sdk';
import { findChat } from '../core/chats.js';
import { logError } from '../core/log.js';
import { t } from '../locales/index.js';
import { report } from '../core/stats.js';
import { createMode } from '../settings/modes.js';
import { chatPanel } from '../ui/chatpanel.js';
import { findFeature } from '../features/index.js';
import { deleteSecret, KEYED, saveSecret, secretNames } from '../services/secrets.js';
import { featurePage, exportPage, featuresPage, homePage, modesPage, setupPage } from '../ui/menu.js';
import { faqPage } from '../ui/notes.js';
import { status } from './control.js';
import { availableCommands } from './index.js';

export const start = {
  name: 'start',
  where: 'bot',
  async run(context) {
    const { ownerId, connection, settings, args } = context;
    const chatId = /^bizChat(\d+)$/.exec(args)?.[1]; // sent by Telegram's "Manage Bot" button
    if (chatId) {
      const chat = connection && (await findChat(connection.id, Number(chatId)));
      return chat ? chatPanel(ownerId, chat) : { text: t('chat_unknown') };
    }
    await publishCommands(ownerId, availableCommands(settings, 'bot', await secretNames(ownerId)));
    if (settings.explain('mode').source !== 'owner') return setupPage();
    return { text: `${t('start')}\n\n${(await status.run(context)).text}\n\n${t('try_help')}` };
  },
};

async function publishCommands(ownerId, commands) {
  try {
    await api.setMyCommands({
      scope: { type: 'chat', chat_id: ownerId },
      commands: commands.filter((command) => !command.custom).slice(0, 100) // the most Telegram takes
        .map(({ name }) => ({ command: name, description: t(`command.${name}`) })),
    });
  } catch (error) {
    logError('setMyCommands', error); // only a convenience, so /start continues
  }
}

export const settingsMenu = { name: 'settings', where: 'bot', run: () => homePage() };
export const mode = {
  name: 'mode',
  where: 'bot',
  async run({ ownerId, args, usage }) {
    const [, name] = /^save\s+(.+)$/i.exec(args) ?? [];
    if (args && !name) return { error: usage };
    if (name) await createMode(ownerId, name);
    return modesPage(ownerId);
  },
};
export const exportMenu = { name: 'export', where: 'bot', run: () => exportPage() };
export const stats = {
  name: 'stats',
  where: 'bot',
  async run({ ownerId }) {
    const { messages, people, replies, responseSeconds, rules, unanswered } = await report(ownerId, 7);
    const lines = [
      t('stats', { messages, people, replies, response: responseSeconds === null ? t('no_answers_yet') : t('minutes', { count: Math.round(responseSeconds / 60) }) }),
      rules.length && `${t('stats_rules')}\n${rules.map((rule) => `- ${rule.name}: ${rule.count}`).join('\n')}`,
      unanswered.length && `${t('stats_unanswered')}\n${unanswered.slice(0, 10).map((q) => `- ${q.person}: ${q.text.slice(0, 150)}`).join('\n')}`,
    ];
    return { text: lines.filter(Boolean).join('\n\n') };
  },
};
export const featuresMenu = { name: 'features', where: 'bot', run: ({ ownerId }) => featuresPage(ownerId) };

// Every command ends an unfinished edit, so this one only has to say so.
export const cancel = { name: 'cancel', where: 'bot', run: () => ({ text: t('cancelled') }) };

const featureMenu = (name, id) => ({ name, where: 'bot', run: ({ ownerId }) => featurePage(ownerId, findFeature(id)) });
export const hours = featureMenu('hours', 'hours');
export const rules = featureMenu('rules', 'keywords');
export const log = featureMenu('log', 'log');
export const faq = { name: 'faq', where: 'bot', run: ({ ownerId }) => faqPage(ownerId) };

/** Stores the key of a service. The message with the key is deleted and the key never shown. */
export const key = {
  name: 'key',
  where: 'bot',
  async run({ ownerId, message, args }) {
    const [service = '', value] = args.split(/\s+/);
    const name = service.toLowerCase();
    if (!Object.hasOwn(KEYED, name) || !value) {
      const stored = await secretNames(ownerId);
      const lines = Object.entries(KEYED).map(([id, url]) => `- ${id}: ${stored.includes(id) ? t('key_stored') : t('key_missing', { url })}`);
      return { text: `${t('keys')}\n${lines.join('\n')}` };
    }
    if (value.toLowerCase() === 'off') {
      await deleteSecret(ownerId, name);
      return { text: t('key_removed', { service: name }) };
    }
    await saveSecret(ownerId, name, value);
    try {
      await api.deleteMessage({ chat_id: message.chat.id, message_id: message.message_id });
    } catch (error) {
      logError('deleteMessage', error);
      return { text: t('key_saved_delete', { service: name }) };
    }
    return { text: t('key_saved', { service: name }) };
  },
};
