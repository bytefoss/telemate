import { upcomingBookings } from '../lib/core/bookings.js';
import { getChat } from '../lib/core/chats.js';
import { forOwner } from '../lib/core/endpoint.js';
import { cancelAndTell } from '../lib/ui/work.js';

/** Upcoming bookings. With `cancel`, cancels that one first and tells the person. */
export default forOwner(async ({ cancel }, ownerId) => {
  if (Number.isSafeInteger(cancel)) await cancelAndTell(ownerId, cancel);
  const rows = (await upcomingBookings(ownerId)).slice(0, 100);
  const people = await Promise.all(rows.map((row) => getChat(row.chatId)));
  return { bookings: rows.map(({ id, chatId, service, startsAt, endsAt }, i) => ({ id, chatId, person: people[i]?.name ?? null, service, startsAt, endsAt })) };
});
