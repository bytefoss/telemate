import { aiReply } from '../lib/core/ai.js';
import { logError } from '../lib/core/log.js';

// Writes an answer with the owner's AI, which is too slow for a handler.
export default async function (input) {
  try {
    await aiReply(input);
  } catch (error) {
    logError('aiReply', error);
  }
}
