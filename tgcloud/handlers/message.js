import { handleUpdate } from '../lib/core/update.js';
import { onBotMessage } from '../lib/ui/botchat.js';

export default handleUpdate('message', onBotMessage);
