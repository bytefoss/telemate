import { handleUpdate } from '../lib/core/update.js';
import { readable } from '../lib/core/rich.js';
import { onBotMessage } from '../lib/ui/botchat.js';

export default handleUpdate('message', (message) => onBotMessage(readable(message)));
