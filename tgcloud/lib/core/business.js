import { runChatCommand } from '../commands/run.js';
import { loadSettings } from '../settings/index.js';
import { autoReply } from './autoreply.js';
import { touchChat, updateChat } from './chats.js';
import { classify } from './classify.js';
import { getConnection } from './connections.js';
import { now } from './time.js';

export async function onBusinessMessage(message) {
  const connection = await getConnection(message.business_connection_id);
  if (!connection) return;
  const kind = classify(message, connection.ownerId);
  if (kind === 'ignore') return;

  const { chat, isNew } = await touchChat(connection, message, { incoming: kind !== 'owner' });
  if (kind === 'incoming') await autoReply(connection, chat, isNew, message);
  if (kind === 'owner') {
    const settings = await loadSettings(connection.ownerId, chat);
    if (!(await runChatCommand({ connection, chat, message, settings }))) await pauseAfterReply(chat, settings);
  }
}

/** The owner answered by hand, so the bot stays quiet here for a while. */
async function pauseAfterReply(chat, settings) {
  const until = now() + settings.get('owner_pause.minutes') * 60;
  if (until > now() && until > chat.pausedUntil) await updateChat(chat, { pausedUntil: until });
}
