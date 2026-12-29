import { EndpointError } from 'sdk';
import { t } from '../locales/index.js';
import { getChat } from './chats.js';
import { getConnection } from './connections.js';
import { UserError } from './errors.js';
import { logError } from './log.js';
import { hasOwner, isOwner } from './owner.js';

/**
 * Wraps an endpoint: run(input, ownerId, premium). The owner, and whether they have Telegram Premium, comes from the init data the platform
 * verified, never from the input.
 */
export const forOwner = (run) => async (input, ctx) => {
  const id = ctx?.initData?.user?.id;
  if (!isOwner(id)) throw new EndpointError(id && !hasOwner() ? t('no_owner', { id }) : t('app_not_owner'), { code: 'NOT_OWNER' });
  try {
    return await run(input ?? {}, id, Boolean(ctx.initData.user.is_premium));
  } catch (error) {
    if (error instanceof UserError) throw new EndpointError(error.message, { code: error.code });
    logError('endpoint', error); // the platform would log the message, which can quote what people wrote
    throw new EndpointError(t('app_failed'), { code: 'FAILED' });
  }
};

export const invalid = () => new UserError(t('app_invalid'));
export const missing = () => new UserError(t('no_entry'), 'NOT_FOUND');

/** The chat with this ID, only when it belongs to this owner. */
export async function chatOf(ownerId, id) {
  const chat = Number.isSafeInteger(id) ? await getChat(id) : null;
  const connection = chat && (await getConnection(chat.connectionId));
  if (connection?.ownerId !== ownerId) throw missing();
  return { chat, connection };
}
