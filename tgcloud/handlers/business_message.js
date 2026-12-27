import { handleUpdate } from '../lib/core/update.js';
import { onBusinessMessage } from '../lib/core/business.js';

export default handleUpdate('business_message', onBusinessMessage);
