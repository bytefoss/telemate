import { handleUpdate } from '../lib/core/update.js';
import { onBusinessMessage } from '../lib/core/business.js';
import { readable } from '../lib/core/rich.js';

export default handleUpdate('business_message', (message) => onBusinessMessage(readable(message)));
