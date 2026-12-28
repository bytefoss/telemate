import { cache, fetch, kv } from 'sdk';
import { sha256 } from '../core/encoding.js';
import { UserError } from '../core/errors.js';
import { now } from '../core/time.js';
import { t } from '../locales/index.js';

/** A problem the owner can read. Anything else counts as a crash. */
export class ServiceError extends UserError {
  name = 'ServiceError';
}
// What an answer of a service with the owner's key means.
const REFUSED = { 401: 'service_key', 402: 'service_credit', 403: 'service_key', 404: 'service_model', 429: 'service_busy' };
export const notFound = () => new ServiceError(t('lookup_not_found'));

/**
 * Asks an outside service and returns what `read` makes of its JSON answer.
 *   ttl    seconds to keep the result, 0 to never store it
 *   limit  requests per service and day
 *   keyed  true when it uses a key and a model the owner chose, so refusals can be explained
 * shortcut: no timeout of our own, because the platform documents neither timers nor
 * AbortSignal. Lookups run in a task, so a slow service delays nothing else.
 */
export async function lookup(service, url, { ttl = 3600, limit, read, keyed, ...options }) {
  const key = ttl && `lookup:${sha256(url + (options.body ?? ''))}`;
  const known = ttl ? await cache.get(key) : null;
  if (known) return known;

  const day = Math.floor(now() / 86400);
  if ((await kv.incr(`lookups:${service.replace(/\W/g, '')}:${day}`, 1, { ttl: 2 * 86400 })) > limit) {
    throw new ServiceError(t('lookup_limit', { service }));
  }
  let data;
  let response;
  try {
    response = await fetch(url, { ...options, headers: { 'User-Agent': 'TeleMate', ...options.headers } });
    if (response.ok) data = await response.json();
  } catch {
    throw new ServiceError(t('lookup_down', { service })); // the cause may quote the URL, and with it what was asked
  }
  if (keyed && REFUSED[response.status]) throw new ServiceError(t(REFUSED[response.status], { service }));
  if (response.status === 404) throw notFound();
  if (!response.ok) throw new ServiceError(t('lookup_down', { service }));
  let result;
  try {
    result = read(data);
  } catch (error) {
    throw error instanceof ServiceError ? error : new ServiceError(t('lookup_down', { service }));
  }
  if (ttl) await cache.set(key, result, { ttl });
  return result;
}
