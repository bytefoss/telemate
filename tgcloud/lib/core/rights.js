import { kv } from 'sdk';
import { t } from '../locales/index.js';
import { notifyOwner } from './notify.js';

const warned = (connection, right) => `warned:${connection.ownerId}:${right}`;

/** Checks a business right. When it is missing, tells the owner once until it is granted again. */
export async function requireRight(connection, right) {
  if (connection.rights[right]) return true;
  const key = warned(connection, right);
  if ((await kv.add(key, 1)) && !(await notifyOwner(connection, t('missing_right', { right: t(`right.${right}`) })))) await kv.delete(key);
  return false;
}

export async function forgetWarnings(connection) {
  for (const right of Object.keys(connection.rights)) await kv.delete(warned(connection, right));
}
