import { runChatCommand } from '../commands/run.js';
import { loadSettings } from '../settings/index.js';
import { autoReply } from './autoreply.js';
import { findChat, markAnswered, touchChat, updateChat } from './chats.js';
import { classify } from './classify.js';
import { getConnection } from './connections.js';
import { logError } from './log.js';
import { logMessage } from './messagelog.js';
import { rememberMessage, rememberName } from './messages.js';
import { count } from './stats.js';
import { forgetTexts, rememberText } from './texts.js';
import { now } from './time.js';

export async function onBusinessMessage(message) {
  const connection = await getConnection(message.business_connection_id);
  if (!connection) return;
  const kind = classify(message, connection.ownerId);
  if (kind === 'ignore') return;
  if (kind === 'automatic') {
    const known = await findChat(connection.id, message.chat.id);
    if (known) await logMessage(connection, known, message, { mine: true });
    return;
  }

  const { chat: touched, isNew, before } = await touchChat(connection, message, { incoming: kind !== 'owner', waiting: kind === 'incoming' });
  const timer = message.message_auto_delete_timer_changed;
  const chat = timer ? await updateChat(touched, { autoDelete: timer.message_auto_delete_time > 0 }) : touched;
  const settings = await loadSettings(connection.ownerId, chat);
  try {
    if (settings.get('messaging.enabled')) await rememberMessage(chat, message.message_id, kind === 'owner', message.date);
    if (before && settings.get('history.enabled')) await rememberName(chat, before);
  } catch (error) {
    logError('records', error); // replies matter more than bookkeeping
  }

  if (kind === 'incoming') await count(connection.ownerId, settings, 'messages');
  if (kind === 'incoming' && isNew) await count(connection.ownerId, settings, 'people');
  if (timer) await forgetTexts(chat);
  if (kind !== 'owner') await rememberText(connection, chat, message, { mine: false, settings });
  if (kind !== 'owner') await logMessage(connection, chat, message, { mine: false, settings });
  if (kind === 'incoming' && !chat.ignored) await autoReply({ connection, chat, isNew, message, settings });
  if (kind === 'owner' && !(await runChatCommand({ connection, chat, message, settings }))) {
    if (chat.waitingSince) {
      await count(connection.ownerId, settings, 'answered');
      await count(connection.ownerId, settings, 'answer_seconds', Math.max(0, message.date - chat.waitingSince));
    }
    await pauseAfterReply(await markAnswered(chat), settings);
    await rememberText(connection, chat, message, { mine: true, settings });
    await logMessage(connection, chat, message, { mine: true, settings });
  }
}

/** The owner answered by hand, so the bot stays quiet here for a while. */
async function pauseAfterReply(chat, settings) {
  const until = now() + settings.get('owner_pause.minutes') * 60;
  if (until > now() && until > chat.pausedUntil) await updateChat(chat, { pausedUntil: until });
}
