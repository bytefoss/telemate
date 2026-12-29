import { api, BotApiError } from 'sdk';
import { onPurgePress } from '../commands/messages.js';
import { onAiPress } from '../core/ai.js';
import { answerFaq } from '../core/autoreply.js';
import { onPersonPress } from '../core/press.js';
import { isOwner } from '../core/owner.js';
import { onAccountPress } from './account.js';
import { onChatPress } from './chatpanel.js';
import { onConfirmPress } from './confirm.js';
import { onMenuPress } from './menu.js';

// Only for the owner. Each gets (owner ID, rest of the data) and returns a page or null.
const areas = { menu: onMenuPress, chat: onChatPress, purge: onPurgePress, ai: onAiPress, acct: onAccountPress, ask: onConfirmPress };

export async function onCallback({ id, data = '', from, message }) {
  // Answered first, so the button never keeps spinning when something below fails.
  await api.answerCallbackQuery({ callback_query_id: id });
  const [, area, rest] = /^(\w+):(.*)$/.exec(data) ?? [];
  if (area === 'faq') return answerFaq(from, rest); // these two are the only buttons other people get
  if (area === 'go') return onPersonPress(from, rest, message);
  if (!isOwner(from.id) || !message || !Object.hasOwn(areas, area ?? '')) return;

  const page = await areas[area](from.id, rest);
  if (!page) return;
  try {
    await api.editMessageText({ chat_id: message.chat.id, message_id: message.message_id, ...page });
  } catch (error) {
    // 400: the page already looks like this (a double tap) or is too old to edit.
    if (!(error instanceof BotApiError && error.code === 400)) throw error;
  }
}
