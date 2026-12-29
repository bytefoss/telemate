import { api } from 'sdk';
import { runBotCommand } from '../commands/run.js';
import { hasOwner, isOwner } from '../core/owner.js';
import { clearState } from '../core/state.js';
import { t } from '../locales/index.js';
import { onLogChatShared } from './logmenu.js';
import { answerPrompt, importPage, isImport } from './menu.js';

export async function onBotMessage(message) {
  const { chat, from, text } = message;
  if (chat.type !== 'private') return;
  if (!hasOwner()) {
    await api.sendMessage({ chat_id: chat.id, text: t('no_owner', { id: from.id }) });
    return;
  }
  if (!isOwner(from.id)) return;

  let page = null;
  if (message.chat_shared) page = await onLogChatShared(from.id, message.chat_shared);
  else if (isImport(message.document)) page = await importPage(from.id, message.document);
  else if (text?.startsWith('/')) {
    await clearState('prompt', from.id);
    if (await runBotCommand(message)) return;
  } else page = await answerPrompt(from.id, message);
  const { text: reply, ...extra } = page ?? { text: t('try_help') };
  await api.sendMessage({ chat_id: chat.id, text: reply.slice(0, 4096), ...extra });
}
