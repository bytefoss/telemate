const TELEGRAM = 777000; // service notifications, including login codes

/**
 * What a business message means to TeleMate:
 *   ignore    not a person, or sent by this bot or automatically for the owner
 *   command   the owner typed the command prefix
 *   owner     the owner replied by hand
 *   passive   someone wrote, but must not get an automatic reply
 *   incoming  someone wrote and may get one
 */
export function classify(message, ownerId, prefix) {
  const { chat, from } = message;
  if (chat.type !== 'private' || !from || chat.id === ownerId || from.id === TELEGRAM) return 'ignore';
  if (message.sender_business_bot) return 'ignore';
  if (from.id === ownerId) {
    if (message.is_from_offline) return 'ignore';
    const text = message.text ?? message.caption ?? '';
    return text.startsWith(prefix) && /^\p{L}/u.test(text.slice(prefix.length)) ? 'command' : 'owner';
  }
  return from.is_bot || message.is_from_offline ? 'passive' : 'incoming';
}
