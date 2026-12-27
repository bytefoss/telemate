const DAY = 86400;

/** Telegram lets the bot write only in chats with an incoming message in the last 24 hours. */
export const windowOpen = (chat, ts) => chat.lastInAt != null && ts - chat.lastInAt < DAY;
