import { db } from 'sdk';
import { and, asc, eq, gt, sql } from 'sdk/db';
import { bookings } from '../../schema.js';
import { t } from '../locales/index.js';
import { goButton } from './flow.js';
import { openingPlan, rangesOf } from './hours.js';
import { addJob } from './jobs.js';
import { notifyOwner } from './notify.js';
import { formatDay, formatMoment, formatTime, fromLocal, localTime, now } from './time.js';

const DAY = 86400;
const MAX_BUTTONS = 60;

const upcoming = (...conditions) => db.select().from(bookings)
  .where(and(eq(bookings.status, 'booked'), gt(bookings.endsAt, now()), ...conditions)).orderBy(asc(bookings.startsAt)).limit(1000).all();
export const upcomingBookings = (ownerId) => upcoming(eq(bookings.ownerId, ownerId));
export const getBooking = (ownerId, id) => db.select().from(bookings).where(and(eq(bookings.id, id), eq(bookings.ownerId, ownerId))).get();
export const describeBooking = ({ service, startsAt }, timeZone) => `${service}, ${formatMoment(startsAt, timeZone)}`;

/** Start times of a service on the local day of `ts` (plus `offset` days), booked or not. */
function startsOn(plan, { minutes }, settings, ts, offset = 0) {
  const today = localTime(ts, plan.timeZone);
  const earliest = now() + settings.get('bookings.notice_hours') * 3600;
  const latest = now() + (settings.get('bookings.days') + 1) * DAY;
  const starts = [];
  for (const [from, to] of rangesOf(plan, ts, offset)) {
    for (let minute = from; minute + minutes <= to; minute += minutes) {
      const at = fromLocal({ ...today, day: today.day + offset }, minute, plan.timeZone);
      if (at >= earliest && at < latest) starts.push(at);
    }
  }
  return starts;
}
const isFree = (taken, at, { minutes }) => !taken.some((b) => b.startsAt < at + minutes * 60 && b.endsAt > at);

/** What a person sees first: their own bookings, then the services. */
export async function bookingMenu({ connection, chat, settings, lang }) {
  const services = settings.get('bookings.services').slice(0, 30);
  if (!services.length || !openingPlan(settings, 'bookings.week')) return null;
  const own = await upcoming(eq(bookings.chatId, chat.id), eq(bookings.ownerId, connection.ownerId));
  const timeZone = settings.get('timezone');
  return {
    text: settings.get('bookings.text') ?? t('booking_menu', {}, lang),
    buttons: [
      ...own.map((b) => [goButton(chat, t('button_unbook', { booking: describeBooking(b, timeZone) }, lang), 'unbook', b.id)]),
      ...services.map(({ name, price }, i) => [goButton(chat, [name, price].filter(Boolean).join(', '), 'svc', i)]),
    ],
  };
}

const back = (chat, lang, ...parts) => [goButton(chat, t('button_back', {}, lang), ...parts)];

export async function daysPage({ connection, chat, settings, lang }, index) {
  const service = settings.get('bookings.services')[index];
  const plan = openingPlan(settings, 'bookings.week');
  if (!service || !plan) return null;
  const taken = await upcomingBookings(connection.ownerId);
  const today = localTime(now(), plan.timeZone);
  const days = Array.from({ length: settings.get('bookings.days') + 1 }, (_, i) => fromLocal({ ...today, day: today.day + i }, 0, plan.timeZone))
    .filter((day) => startsOn(plan, service, settings, day).some((at) => isFree(taken, at, service)));
  return {
    text: t(days.length ? 'booking_day' : 'booking_full', { service: service.name }, lang),
    buttons: [...days.slice(0, MAX_BUTTONS).map((day) => [goButton(chat, formatDay(day, plan.timeZone, lang), 'day', index, day)]), back(chat, lang, 'services')],
  };
}

export async function timesPage({ connection, chat, settings, lang }, index, day) {
  const service = settings.get('bookings.services')[index];
  const plan = openingPlan(settings, 'bookings.week');
  if (!service || !plan) return null;
  const taken = await upcomingBookings(connection.ownerId);
  const times = startsOn(plan, service, settings, day).filter((at) => isFree(taken, at, service)).slice(0, MAX_BUTTONS)
    .map((at) => goButton(chat, formatTime(at, plan.timeZone), 'slot', index, at));
  const rows = Array.from({ length: Math.ceil(times.length / 4) }, (_, i) => times.slice(i * 4, i * 4 + 4));
  return {
    text: t(times.length ? 'booking_time' : 'booking_full', { service: service.name, day: formatDay(day, plan.timeZone, lang) }, lang),
    buttons: [...rows, back(chat, lang, 'svc', index)],
  };
}

/** The service when `at` is one of its start times, else null. A late range can begin the day before. */
function serviceAt(settings, index, at) {
  const service = settings.get('bookings.services')[index];
  const plan = openingPlan(settings, 'bookings.week');
  const offered = service && plan && [0, -1].some((offset) => startsOn(plan, service, settings, at, offset).includes(at));
  return offered ? service : null;
}

export function confirmPage({ chat, settings, lang }, index, at) {
  const service = serviceAt(settings, index, at);
  if (!service) return null;
  const booking = describeBooking({ service: service.name, startsAt: at }, settings.get('timezone'));
  return {
    text: t('booking_confirm', { booking }, lang),
    buttons: [[goButton(chat, t('button_book', {}, lang), 'book', index, at)], back(chat, lang, 'svc', index)],
  };
}

export async function book(context, index, at) {
  const { connection, chat, settings, lang } = context;
  const service = serviceAt(settings, index, at);
  if (!service) return null;
  const { ownerId } = connection;
  const own = await upcoming(eq(bookings.chatId, chat.id), eq(bookings.ownerId, ownerId));
  if (own.length >= settings.get('bookings.per_person')) return { text: t('booking_too_many', {}, lang), buttons: [back(chat, lang, 'services')] };

  const endsAt = at + service.minutes * 60;
  const key = `${chat.id}/${at}/${index}`;
  // One statement, so two people tapping at the same moment cannot both get the time.
  await db.run(sql`INSERT INTO bookings (key, owner_id, chat_id, service, starts_at, ends_at, status)
    SELECT ${key}, ${ownerId}, ${chat.id}, ${service.name}, ${at}, ${endsAt}, 'booked'
    WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE owner_id = ${ownerId} AND status = 'booked' AND starts_at < ${endsAt} AND ends_at > ${at})`);
  const booking = await db.select().from(bookings).where(and(eq(bookings.key, key), eq(bookings.status, 'booked'))).get();
  if (!booking) return { text: t('booking_taken', {}, lang), buttons: [back(chat, lang, 'svc', index)] };

  const text = describeBooking(booking, settings.get('timezone'));
  const remindAt = at - settings.get('bookings.reminder_hours') * 3600;
  if (remindAt > now() && remindAt < at) await addJob({ ownerId, chatId: chat.id, kind: 'booking', runAt: remindAt, payload: { bookingId: booking.id } });
  await notifyOwner(connection, t('booking_new', { booking: text, name: chat.name }), panelButton(chat));
  return { text: t('booking_done', { booking: text }, lang), buttons: [[goButton(chat, t('button_unbook', { booking: text }, lang), 'unbook', booking.id)]] };
}
const panelButton = (chat) => ({ reply_markup: { inline_keyboard: [[{ text: t('button_panel'), callback_data: `chat:${chat.id}:panel` }]] } });

/** Resolves to the booking when this call cancelled it. The key is freed so the time can be booked again. */
export const cancelBooking = async (conditions) => (await db.update(bookings)
  .set({ status: 'cancelled', key: sql`${bookings.key} || '/' || ${bookings.id}` })
  .where(and(eq(bookings.status, 'booked'), gt(bookings.startsAt, now()), ...conditions)).returning())[0];

export async function unbook({ connection, chat, settings, lang }, id) {
  const booking = await cancelBooking([eq(bookings.id, id), eq(bookings.chatId, chat.id)]);
  if (!booking) return null;
  const text = describeBooking(booking, settings.get('timezone'));
  await notifyOwner(connection, t('booking_cancelled_by', { booking: text, name: chat.name }), panelButton(chat));
  return { text: t('booking_cancelled', { booking: text }, lang) };
}
export const cancelForOwner = (ownerId, id) => cancelBooking([eq(bookings.id, id), eq(bookings.ownerId, ownerId)]);
