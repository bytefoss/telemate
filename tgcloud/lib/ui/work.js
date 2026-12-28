import { db } from 'sdk';
import { desc, eq } from 'sdk/db';
import { chats } from '../../schema.js';
import { cancelForOwner, describeBooking, getBooking, upcomingBookings } from '../core/bookings.js';
import { getChat } from '../core/chats.js';
import { getConnection } from '../core/connections.js';
import { sendAsOwner } from '../core/send.js';
import { formatMoment } from '../core/time.js';
import { describeAnswers, findRequests, getRequest, setRequestStatus } from '../core/work.js';
import { languageOf, t } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';
import { backTo, button, page, shorten } from './format.js';

const SHOWN = 30;

// --- people ---------------------------------------------------------------------
/** People of the owner whose name, username, tag or stage matches. */
export async function searchPeople(connection, query = '') {
  // shortcut: searches the 1000 most recent people, use SQL when someone has more.
  const rows = await db.select().from(chats).where(eq(chats.connectionId, connection.id)).orderBy(desc(chats.lastInAt)).limit(1000).all();
  const word = query.trim().toLowerCase().replace(/^@/, '');
  return rows.filter((chat) => !word || chat.name.toLowerCase().includes(word) || chat.username?.toLowerCase().includes(word)
    || chat.tags?.includes(word) || chat.stage?.toLowerCase() === word);
}
export async function peoplePage(connection, query) {
  const found = connection ? await searchPeople(connection, query) : [];
  if (!found.length) return { text: t('no_people') };
  return {
    text: t('people_page', { count: found.length }),
    reply_markup: { inline_keyboard: found.slice(0, SHOWN).map((chat) =>
      [{ text: shorten([chat.name, chat.stage, ...(chat.tags ?? [])].filter(Boolean).join(' · '), 60), callback_data: `chat:${chat.id}:panel` }]) },
  };
}

// --- forms and orders -------------------------------------------------------------
export async function requestsPage(ownerId, kind) {
  const rows = await findRequests(ownerId, kind);
  const people = await Promise.all(rows.map((row) => getChat(row.chatId)));
  return page(t(rows.length ? `requests_${kind}` : `no_requests_${kind}`), [
    ...rows.map((row, i) => [button(shorten(`#${row.id} ${row.title} · ${people[i]?.name ?? '?'} · ${row.status}`, 60), `request:${row.id}`)]),
    backTo(`feature:${kind}s`),
  ]);
}

async function requestPage(ownerId, id) {
  const request = await getRequest(ownerId, id);
  if (!request) return null;
  const settings = await loadSettings(ownerId);
  const chat = await getChat(request.chatId);
  const text = t('request_page', {
    id: request.id, title: request.title, name: chat?.name ?? '?', time: formatMoment(request.createdAt, settings.get('timezone')),
    status: request.status, answers: describeAnswers(request.answers),
  });
  return page(shorten(text, 4096), [
    ...settings.get('orders.statuses').map((status, i) => [button(status, `request_set:${request.id}:${i}`)]),
    ...(chat ? [[{ text: t('button_panel'), callback_data: `chat:${chat.id}:panel` }]] : []),
    backTo(`${request.kind}s`),
  ]);
}

/** Tells the person about something the owner decided. A closed chat is reported to the owner. */
async function tell(chatRowId, write) {
  const chat = await getChat(chatRowId);
  const connection = chat && (await getConnection(chat.connectionId));
  if (!connection) return;
  const settings = await loadSettings(connection.ownerId, chat);
  await sendAsOwner(connection, chat, { method: 'sendMessage', params: { text: write(languageOf(settings, chat)) } }, { manual: true });
}

/** Sets one of the owner's statuses and tells the person. False when there is no such request or status. */
export async function changeStatus(ownerId, id, status) {
  const request = await getRequest(ownerId, id);
  if (!request || !(await loadSettings(ownerId)).get('orders.statuses').includes(status)) return false;
  if (request.status !== status) {
    await setRequestStatus(request, status);
    await tell(request.chatId, (lang) => t('request_status', { title: request.title, status }, lang));
  }
  return true;
}
async function setStatus(ownerId, id, index) {
  const status = (await loadSettings(ownerId)).get('orders.statuses')[index];
  return (await changeStatus(ownerId, id, status)) ? requestPage(ownerId, id) : null;
}

// --- bookings -----------------------------------------------------------------------
export async function bookingsPage(ownerId) {
  const timeZone = (await loadSettings(ownerId)).get('timezone');
  const rows = (await upcomingBookings(ownerId)).slice(0, SHOWN);
  const people = await Promise.all(rows.map((row) => getChat(row.chatId)));
  return page(t(rows.length ? 'bookings_page' : 'no_bookings'), [
    ...rows.map((row, i) => [button(shorten(`${formatMoment(row.startsAt, timeZone)} ${row.service} · ${people[i]?.name ?? '?'}`, 60), `booking:${row.id}`)]),
    backTo('feature:bookings'),
  ]);
}

async function bookingPage(ownerId, id, asking) {
  const booking = await getBooking(ownerId, id);
  if (!booking) return null;
  const chat = await getChat(booking.chatId);
  const text = `${describeBooking(booking, (await loadSettings(ownerId)).get('timezone'))}\n${chat?.name ?? '?'}\n${t(`booking_is_${booking.status}`)}`;
  if (asking) return page(`${text}\n\n${t('booking_cancel_confirm')}`, [[button(t('button_cancel_booking'), `booking_yes:${id}`)], backTo(`booking:${id}`)]);
  return page(text, [
    ...(booking.status === 'booked' ? [[button(t('button_cancel_booking'), `booking_cancel:${id}`)]] : []),
    ...(chat ? [[{ text: t('button_panel'), callback_data: `chat:${chat.id}:panel` }]] : []),
    backTo('bookings'),
  ]);
}

/** Cancels a booking and tells the person. */
export async function cancelAndTell(ownerId, id) {
  const booking = await cancelForOwner(ownerId, id);
  if (booking) {
    const timeZone = (await loadSettings(ownerId)).get('timezone');
    await tell(booking.chatId, (lang) => t('booking_cancelled', { booking: describeBooking(booking, timeZone) }, lang));
  }
}
async function cancelByOwner(ownerId, id) {
  await cancelAndTell(ownerId, id);
  return bookingPage(ownerId, id);
}

/** "menu:" buttons of these pages: (owner ID, ID, index). */
export const workActions = {
  orders: (ownerId) => requestsPage(ownerId, 'order'),
  forms: (ownerId) => requestsPage(ownerId, 'form'),
  bookings: (ownerId) => bookingsPage(ownerId),
  request: requestPage,
  request_set: setStatus,
  booking: (ownerId, id) => bookingPage(ownerId, id),
  booking_cancel: (ownerId, id) => bookingPage(ownerId, id, true),
  booking_yes: cancelByOwner,
};
