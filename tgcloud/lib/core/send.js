import { api, BotApiError, tasks } from 'sdk';
import { t } from '../locales/index.js';
import { logError } from './log.js';
import { notifyOwner } from './notify.js';
import { requireRight } from './rights.js';
import { now } from './time.js';
import { windowOpen } from './window.js';

const MAX_RETRIES = 3;

/**
 * The only way to write in a connected chat. Checks the right and the 24-hour window first.
 * Resolves to true when the message was sent or is queued for a retry.
 */
export async function sendAsOwner(connection, chat, { method, params }, attempt = 0) {
  if (!(await requireRight(connection, 'can_reply'))) return false;
  if (!windowOpen(chat, now())) {
    const text = params.text ?? params.caption ?? '';
    await notifyOwner(connection, t('window_closed', { name: chat.name, text }));
    return false;
  }
  try {
    await api[method]({ business_connection_id: connection.id, chat_id: chat.chatId, ...params });
    return true;
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    const delay = error.parameters?.retry_after;
    if (delay && attempt < MAX_RETRIES) {
      const input = { connectionId: connection.id, chatRowId: chat.id, request: { method, params }, attempt: attempt + 1 };
      await tasks.enqueue('retrySend', input, { delay });
      return true;
    }
    logError('sendAsOwner', error);
    return false;
  }
}
