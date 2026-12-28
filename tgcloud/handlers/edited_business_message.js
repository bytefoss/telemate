import { handleUpdate } from '../lib/core/update.js';
import { onBusinessEdit } from '../lib/core/messagelog.js';

export default handleUpdate('edited_business_message', onBusinessEdit);
