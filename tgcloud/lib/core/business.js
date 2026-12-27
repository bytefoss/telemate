import { loadSettings } from '../settings/index.js';
import { autoReply } from './autoreply.js';
import { touchChat, updateChat } from './chats.js';
import { classify } from './classify.js';
import { getConnection } from './connections.js';
import { now } from './time.js';

export async function onBusinessMessage(message) {
  const connection = await getConnection(message.business_connection_id);
  if (!connection) return;
  const settings = await loadSettings(connection.ownerId);
  const kind = classify(message, connection.ownerId, settings.get('command_prefix'));
  if (kind === 'ignore') return;

  const incoming = kind === 'incoming' || kind === 'passive';
  const { chat, isNew } = await touchChat(connection, message, { incoming });
  if (kind === 'incoming') await autoReply(connection, chat, isNew, message);
  if (kind === 'owner') {
    const until = now() + settings.get('owner_pause.minutes') * 60;
    if (until > now() && until > chat.pausedUntil) await updateChat(chat, { pausedUntil: until });
  }
}
