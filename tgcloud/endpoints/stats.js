import { forOwner } from '../lib/core/endpoint.js';
import { report } from '../lib/core/stats.js';

export default forOwner(({ days }, ownerId) => report(ownerId, [7, 30, 90].includes(days) ? days : 7));
