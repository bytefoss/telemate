import { api } from 'sdk';
import { saveConnection } from '../core/connections.js';
import { notifyOwner } from '../core/notify.js';
import { hasOwner } from '../core/owner.js';
import { requireRight } from '../core/rights.js';
import { t } from '../locales/index.js';

export async function onBusinessConnection(update) {
  if (!hasOwner()) {
    if (update.is_enabled) await api.sendMessage({ chat_id: update.user_chat_id, text: t('no_owner', { id: update.user.id }) });
    return;
  }
  const saved = await saveConnection(update);
  if (saved?.isNew) {
    await notifyOwner(saved.connection, t('connected'));
    await requireRight(saved.connection, 'can_reply');
  }
}
