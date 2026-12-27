import { kv } from 'sdk';
import { logError } from './log.js';

async function firstTime(updateId) {
  if (updateId === undefined) return true; // `tgcloud run` without --ctx
  try {
    return await kv.add(`update:${updateId}`, 1, { ttl: 2 * 86400 });
  } catch (error) {
    logError('dedupe', error);
    return true;
  }
}

/** Wraps a handler: skips repeated updates and keeps one failure from surfacing as a crash. */
export const handleUpdate = (name, handler) => async (payload, ctx) => {
  if (!(await firstTime(ctx?.update?.update_id))) return;
  try {
    await handler(payload);
  } catch (error) {
    logError(name, error);
  }
};
