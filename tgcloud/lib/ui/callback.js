import { api, BotApiError } from 'sdk';
import { isOwner } from '../core/owner.js';
import { onChatPress } from './chatpanel.js';
import { onMenuPress } from './menu.js';

export async function onCallback({ id, data = '', from, message }) {
  // Answered first, so the button never keeps spinning when something below fails.
  await api.answerCallbackQuery({ callback_query_id: id });
  if (!isOwner(from.id) || !message) return;

  const [area, rest] = [data.slice(0, 5), data.slice(5)];
  const page = area === 'menu:' ? await onMenuPress(from.id, rest)
    : area === 'chat:' ? await onChatPress(from.id, rest) : null;
  if (!page) return;
  try {
    await api.editMessageText({ chat_id: message.chat.id, message_id: message.message_id, ...page });
  } catch (error) {
    // 400: the page already looks like this (a double tap) or is too old to edit.
    if (!(error instanceof BotApiError && error.code === 400)) throw error;
  }
}
