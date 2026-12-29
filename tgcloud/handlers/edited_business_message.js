import { handleUpdate } from '../lib/core/update.js';
import { onBusinessEdit } from '../lib/core/messagelog.js';
import { readable } from '../lib/core/rich.js';

export default handleUpdate('edited_business_message', (message) => onBusinessEdit(readable(message)));
