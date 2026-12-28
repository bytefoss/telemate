export const normalize = (text) => text.normalize('NFKC').trim().toLowerCase();
/** Whether a message is exactly one of the words that open something. */
export const isWord = (message, words) => Boolean(message.text) && words.some((word) => normalize(word) === normalize(message.text));
