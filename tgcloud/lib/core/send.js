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
 *   edit    ID of the owner's message to turn into this one. Falls back to sending.
 *   manual  The owner asked for it, so a failure is always reported to them, and a chat
 *           without any recorded history is tried instead of treated as closed.
 * Resolves to 'edited', 'sent', 'queued' (retried later) or false.
 */
export async function sendAsOwner(connection, chat, request, { attempt = 0, edit, manual = false } = {}) {
  const { method, params } = request;
  const about = { name: chat.name, text: params.text ?? params.caption ?? '' };
  const target = { business_connection_id: connection.id, chat_id: chat.chatId };

  if (!(await requireRight(connection, 'can_reply'))) {
    if (manual) await notifyOwner(connection, t('not_sent', about));
    return false;
  }
  if (!windowOpen(chat, now()) && !(manual && chat.lastInAt === null)) {
    await notifyOwner(connection, t('window_closed', about));
    return false;
  }
  if (edit && method === 'sendMessage') {
    if (await attemptCall('editMessageText', { ...target, message_id: edit, ...params })) return 'edited';
  }
  try {
    await api[method]({ ...target, ...params });
    return 'sent';
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    const delay = error.parameters?.retry_after;
    if (delay && attempt < MAX_RETRIES) {
      const input = { connectionId: connection.id, chatRowId: chat.id, request, attempt: attempt + 1, manual };
      await tasks.enqueue('retrySend', input, { delay });
      return 'queued';
    }
    logError('sendAsOwner', error);
    if (manual) await notifyOwner(connection, t('not_sent', about));
    return false;
  }
}

/** Deletes messages of a connected chat. Check the matching right first. */
export const deleteAsOwner = (connection, messageIds) =>
  attemptCall('deleteBusinessMessages', { business_connection_id: connection.id, message_ids: messageIds });

/** Resolves to false, and logs, when Telegram refuses the call. */
async function attemptCall(method, params) {
  try {
    await api[method](params);
    return true;
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    logError(method, error);
    return false;
  }
}
