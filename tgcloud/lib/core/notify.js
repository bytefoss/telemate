import { api, BotApiError } from 'sdk';
import { logError } from './log.js';

/** Sends to the owner's private bot chat. Resolves to false when that fails, e.g. the bot was never opened. */
export async function notifyOwner(connection, text, extra = {}) {
  try {
    await api.sendMessage({ chat_id: connection.userChatId, text: text.slice(0, 4096), ...extra });
    return true;
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    logError('notifyOwner', error);
    return false;
  }
}
