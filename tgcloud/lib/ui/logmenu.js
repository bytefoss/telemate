import { api } from 'sdk';
import { setLogChat } from '../core/messagelog.js';
import { t } from '../locales/index.js';
import { backTo, button, page } from './format.js';

export const logButtons = () => [[button(t('button_log_here'), 'log:here')], [button(t('button_log_pick'), 'log:pick')]];

// Telegram requires every one of these fields.
const RIGHTS = {
  is_anonymous: false, can_manage_chat: true, can_delete_messages: false, can_manage_video_chats: false, can_restrict_members: false,
  can_promote_members: false, can_change_info: false, can_invite_users: false, can_post_stories: false, can_edit_stories: false,
  can_delete_stories: false, can_send_welcome_messages: false,
};
const chatButton = (id, text, channel, extra) => {
  const rights = { ...RIGHTS, ...extra };
  return [{ text, request_chat: { request_id: id, chat_is_channel: channel, user_administrator_rights: { ...rights, can_promote_members: true, can_invite_users: true }, bot_administrator_rights: rights } }];
};

export async function onLogPress(ownerId, action) {
  if (action === 'here') return page(await setLogChat(ownerId, ownerId), [backTo('feature:log')]);
  if (action !== 'pick') return null;
  await api.sendMessage({
    chat_id: ownerId,
    text: t('log_pick'),
    reply_markup: {
      keyboard: [chatButton(1, t('button_log_group'), false, { can_manage_topics: true }), chatButton(2, t('button_log_channel'), true, { can_post_messages: true })],
      resize_keyboard: true, one_time_keyboard: true,
    },
  });
  return null;
}

/** The owner picked a chat with one of the buttons above. */
export const onLogChatShared = async (ownerId, { chat_id: chatId }) =>
  ({ text: await setLogChat(ownerId, chatId), reply_markup: { remove_keyboard: true } });
