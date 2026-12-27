import { retryAutoReply } from '../lib/core/autoreply.js';

// Queued when Telegram asked the bot to slow down.
export default (input) => retryAutoReply(input);
