import { handleUpdate } from '../lib/core/update.js';
import { onCallback } from '../lib/ui/chatpanel.js';

export default handleUpdate('callback_query', onCallback);
