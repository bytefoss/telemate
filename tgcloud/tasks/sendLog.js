import { sendLog } from '../lib/core/messagelog.js';

// Copies messages to the owner's log chat, apart from the replies so a failure cannot stop those.
export default (input) => sendLog(input);
