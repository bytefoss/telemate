import { retrySend } from '../lib/core/autoreply.js';

// Queued when Telegram asked the bot to slow down.
export default (input) => retrySend(input);
