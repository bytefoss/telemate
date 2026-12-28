import { getChat } from '../lib/core/chats.js';
import { forOwner, invalid } from '../lib/core/endpoint.js';
import { findRequests } from '../lib/core/work.js';
import { loadSettings } from '../lib/settings/index.js';
import { changeStatus } from '../lib/ui/work.js';

/** Forms or orders people sent. With `id` and `status`, sets that status first and tells the person. */
export default forOwner(async ({ kind, id, status }, ownerId) => {
  if (!['form', 'order'].includes(kind)) throw invalid();
  if (id !== undefined && !(await changeStatus(ownerId, id, status))) throw invalid();
  const rows = await findRequests(ownerId, kind);
  const people = await Promise.all(rows.map((row) => getChat(row.chatId)));
  return {
    statuses: (await loadSettings(ownerId)).get('orders.statuses'),
    requests: rows.map(({ id: requestId, chatId, title, answers, status: current, createdAt }, i) =>
      ({ id: requestId, chatId, person: people[i]?.name ?? null, title, answers, status: current, createdAt })),
  };
});
