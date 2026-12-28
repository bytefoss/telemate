const TELEGRAM = 777000; // service notifications, including login codes

/**
 * What a business message means to TeleMate:
 *   ignore    not a person, or sent by this bot
 *   automatic Telegram sent it for the owner: an away, greeting or scheduled message
 *   owner     the owner typed something, perhaps a command
 *   passive   someone wrote, but must not get an automatic reply
 *   incoming  someone wrote and may get one
 */
export function classify(message, ownerId) {
  const { chat, from } = message;
  if (chat.type !== 'private' || !from || chat.id === ownerId || from.id === TELEGRAM) return 'ignore';
  if (message.sender_business_bot) return 'ignore';
  if (from.id === ownerId) return message.is_from_offline ? 'automatic' : 'owner';
  return from.is_bot || message.is_from_offline ? 'passive' : 'incoming';
}
