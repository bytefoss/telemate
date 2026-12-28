import { forOwner } from '../lib/core/endpoint.js';
import { applyImport, describeImport, readImport } from '../lib/core/transfer.js';

/** Says what a file would change, or with `confirm` applies it. */
export default forOwner(async ({ text, confirm }, ownerId) => {
  const data = readImport(typeof text === 'string' ? text : '');
  if (confirm === true) await applyImport(ownerId, data);
  return { kind: data.kind, about: describeImport(data), skipped: data.skipped };
});
