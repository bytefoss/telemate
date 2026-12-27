import { api } from 'sdk';
import { findCommand, parseCommand } from '../commands/index.js';
import { execute } from '../commands/run.js';
import { activeConnection } from '../core/connections.js';
import { hasOwner, isOwner } from '../core/owner.js';
import { clearState } from '../core/state.js';
import { t } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';
import { answerPrompt } from './menu.js';

async function answer(ownerId, text) {
  const parsed = parseCommand(text, '/');
  if (!parsed) return (await answerPrompt(ownerId, text)) ?? { text: t('try_help') };

  await clearState('prompt', ownerId);
  const settings = await loadSettings(ownerId);
  const command = findCommand(parsed.word, settings, 'bot');
  if (!command) return { text: t('try_help') };
  if (command.custom) return { text: t('needs_chat', { command: settings.get('command_prefix') + command.name }) };
  const connection = await activeConnection(ownerId);
  const context = { where: 'bot', ownerId, connection, chat: null, settings, args: parsed.args };
  const { error, text: result, ...extra } = await execute(command, context);
  return { text: error ?? result, ...extra };
}

export async function onBotMessage({ chat, from, text }) {
  if (chat.type !== 'private') return;
  if (!hasOwner()) {
    await api.sendMessage({ chat_id: chat.id, text: t('no_owner', { id: from.id }) });
    return;
  }
  if (!isOwner(from.id)) return;
  const { text: reply, ...extra } = await answer(from.id, text);
  await api.sendMessage({ chat_id: chat.id, text: reply.slice(0, 4096), ...extra });
}
