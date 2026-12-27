import { api } from 'sdk';
import { findChat } from '../core/chats.js';
import { logError } from '../core/log.js';
import { t } from '../locales/index.js';
import { chatPanel } from '../ui/chatpanel.js';
import { featuresPage, homePage, modesPage, setupPage } from '../ui/menu.js';
import { commands } from './index.js';
import { help, status } from './control.js';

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
    await publishCommands(ownerId);
    if (settings.explain('mode').source !== 'owner') return setupPage();
    return { text: `${t('start')}\n\n${(await status.run(context)).text}\n\n${help.run({ ...context, args: '' }).text}` };
  },
};

async function publishCommands(ownerId) {
  try {
    await api.setMyCommands({
      scope: { type: 'chat', chat_id: ownerId },
      commands: commands.map(({ name }) => ({ command: name, description: t(`command.${name}`) })),
    });
  } catch (error) {
    logError('setMyCommands', error); // only a convenience, so /start continues
  }
}

export const settingsMenu = { name: 'settings', where: 'bot', run: () => homePage() };
export const mode = { name: 'mode', where: 'bot', run: ({ ownerId }) => modesPage(ownerId) };
export const featuresMenu = { name: 'features', where: 'bot', run: ({ ownerId }) => featuresPage(ownerId) };

// Every command ends an unfinished edit, so this one only has to say so.
export const cancel = { name: 'cancel', where: 'bot', run: () => ({ text: t('cancelled') }) };
