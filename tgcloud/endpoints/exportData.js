import { forOwner } from '../lib/core/endpoint.js';
import { sendExport } from '../lib/core/transfer.js';

/** Sends a file to the owner's bot chat, because a Mini App cannot save files everywhere. */
export default forOwner(async ({ what, id }, ownerId) => {
  await sendExport(ownerId, what, id);
  return {};
});
