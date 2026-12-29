import { api, BotApiError, InputFile, kv, tasks } from 'sdk';
import { t } from '../locales/index.js';
import { addJob } from './jobs.js';
import { logError } from './log.js';
import { logMessage } from './messagelog.js';
import { forgetMessages, rememberMessage } from './messages.js';
import { notifyOwner } from './notify.js';
import { forgetTexts, rememberText } from './texts.js';
import { requireRight } from './rights.js';
import { now } from './time.js';
import { windowOpen } from './window.js';

const MAX_RETRIES = 3;

/**
 * The only way to write in a connected chat. Checks the right and the 24-hour window first.
 * When Telegram refuses a formatted message, its `fallback` is sent, so the person still gets the text.
 *   edit         ID of the owner's message to turn into this one. Falls back to sending.
 *   manual       The owner asked for it, so a failure is always reported to them, and a chat
 *                without any recorded history is tried instead of treated as closed.
 *   deleteAfter  Seconds until the message is deleted again.
 * Resolves to 'edited', 'sent', 'queued' (retried later) or false.
 */
export async function sendAsOwner(connection, chat, request, { attempt = 0, edit, manual = false, deleteAfter } = {}) {
  const { method, params, fallback } = request;
  const text = request.said ?? params.text; // what the log and the AI read
  const about = { name: chat.name, text: text ?? params.caption ?? t('no_text') };
  const target = { business_connection_id: connection.id, chat_id: chat.chatId };
  const done = async (status, messageId, message) => {
    try {
      if (status === 'sent' && messageId) await rememberMessage(chat, messageId, true);
      if (deleteAfter) await addJob({ ownerId: connection.ownerId, chatId: chat.id, kind: 'delete', runAt: now() + deleteAfter, payload: { messageId } });
    } catch (error) {
      logError('after sending', error); // it was sent, so this must not look like a failure
      if (deleteAfter) await notifyOwner(connection, t('not_deleted', about));
    }
    if (message && !deleteAfter) await rememberText(connection, chat, message, { mine: true });
    if (message) await logMessage(connection, chat, message, { mine: true, ours: true });
    return status;
  };

  if (!(await requireRight(connection, 'can_reply'))) {
    if (manual) await notifyOwner(connection, t('not_sent', about));
    return false;
  }
  if (!windowOpen(chat, now()) && !(manual && chat.lastInAt === null)) {
    await notifyOwner(connection, t('window_closed', about));
    return false;
  }
  if (edit && ['sendMessage', 'sendRichMessage'].includes(method)) {
    if (await attemptCall('editMessageText', { ...target, message_id: edit, ...params })) return done('edited', edit, { message_id: edit, date: now(), ...params, text });
  }
  try {
    const message = await api[method]({ ...target, ...params });
    return await done('sent', message?.message_id, message && { date: now(), ...message, ...(text && { text }) });
  } catch (error) {
    if (!(error instanceof BotApiError)) throw error;
    const delay = error.parameters?.retry_after;
    const hasFile = Object.values(params).some((value) => value instanceof InputFile); // cannot be queued
    if (delay && attempt < MAX_RETRIES && !hasFile) {
      const input = { connectionId: connection.id, chatRowId: chat.id, request, attempt: attempt + 1, manual, deleteAfter };
      await tasks.enqueue('retrySend', input, { delay });
      return 'queued';
    }
    logError('sendAsOwner', error);
    if (fallback) {
      const [notice, days] = /RICH_MESSAGE_UNSUPPORTED/.test(error.description) ? ['rich_premium', 30] : ['rich_refused', 1];
      if (await kv.add(`${notice}:${connection.ownerId}`, 1, { ttl: days * 86400 })) await notifyOwner(connection, t(notice, { ...about, reason: error.description }));
      return sendAsOwner(connection, chat, fallback, { edit, manual, deleteAfter });
    }
    if (manual) await notifyOwner(connection, t('not_sent', about));
    return false;
  }
}

/** Deletes up to 100 messages of a connected chat. Check the matching right first. */
export async function deleteAsOwner(connection, chat, messageIds) {
  const params = { business_connection_id: connection.id, message_ids: messageIds };
  if (!(await attemptCall('deleteBusinessMessages', params))) return false;
  await forgetMessages(chat, messageIds);
  await forgetTexts(chat, messageIds);
  return true;
}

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
