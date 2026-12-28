import { getChat } from '../lib/core/chats.js';
import { forOwner } from '../lib/core/endpoint.js';
import { cancelSend, scheduledSends } from '../lib/core/jobs.js';

/** Messages planned for later. With `cancel`, drops that one first. */
export default forOwner(async ({ cancel }, ownerId) => {
  if (Number.isSafeInteger(cancel)) await cancelSend(ownerId, cancel);
  const jobs = (await scheduledSends(ownerId)).slice(0, 100);
  const people = await Promise.all(jobs.map((job) => getChat(job.chatId)));
  return { planned: jobs.map(({ id, runAt, daily, payload }, i) => ({ id, runAt, daily, text: payload.text, person: people[i]?.name ?? null })) };
});
