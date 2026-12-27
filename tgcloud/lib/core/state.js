import { kv } from 'sdk';
import { now } from './time.js';

// Owner-wide switches. The store drops them by itself when they end.
//   pause: { until }    away: { since, until, reason }    prompt: { until, name }
const key = (name, ownerId) => `${name}:${ownerId}`;

export async function getState(ownerId) {
  const [pause, away] = await kv.getMany([key('pause', ownerId), key('away', ownerId)]);
  return { pause, away };
}

export const readState = (name, ownerId) => kv.get(key(name, ownerId));

/** `value.until` is unix seconds, or null for "until switched off". */
export async function setState(name, ownerId, value) {
  await kv.set(key(name, ownerId), value, value.until ? { ttl: Math.max(1, value.until - now()) } : {});
}

export const clearState = (name, ownerId) => kv.delete(key(name, ownerId));
