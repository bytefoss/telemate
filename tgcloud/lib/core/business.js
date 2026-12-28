import { runChatCommand } from '../commands/run.js';
import { loadSettings } from '../settings/index.js';
import { autoReply } from './autoreply.js';
import { markAnswered, touchChat, updateChat } from './chats.js';
import { classify } from './classify.js';
import { getConnection } from './connections.js';
import { logError } from './log.js';
import { rememberMessage, rememberName } from './messages.js';
import { now } from './time.js';

export async function onBusinessMessage(message) {
  const connection = await getConnection(message.business_connection_id);
  if (!connection) return;
  const kind = classify(message, connection.ownerId);
  if (kind === 'ignore') return;

  const { chat, isNew, before } = await touchChat(connection, message, { incoming: kind !== 'owner', waiting: kind === 'incoming' });
  const settings = await loadSettings(connection.ownerId, chat);
  try {
    if (settings.get('messaging.enabled')) await rememberMessage(chat, message.message_id, kind === 'owner', message.date);
    if (before && settings.get('history.enabled')) await rememberName(chat, before);
  } catch (error) {
    logError('records', error); // replies matter more than bookkeeping
  }

  if (kind === 'incoming' && !chat.ignored) await autoReply({ connection, chat, isNew, message, settings });
  if (kind === 'owner' && !(await runChatCommand({ connection, chat, message, settings }))) {
    await pauseAfterReply(await markAnswered(chat), settings);
  }
}

/** The owner answered by hand, so the bot stays quiet here for a while. */
async function pauseAfterReply(chat, settings) {
  const until = now() + settings.get('owner_pause.minutes') * 60;
  if (until > now() && until > chat.pausedUntil) await updateChat(chat, { pausedUntil: until });
}
