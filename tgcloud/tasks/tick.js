import { tick } from '../lib/core/tick.js';

// Runs every minute, see tgcloud.jsonc: scheduled messages, reminders, the summary and cleanup.
export default () => tick();
