import { handleUpdate } from '../lib/core/update.js';
import { onBusinessDeleted } from '../lib/core/messagelog.js';

export default handleUpdate('deleted_business_messages', onBusinessDeleted);
