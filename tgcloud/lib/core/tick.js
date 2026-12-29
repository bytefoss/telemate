import { db, kv } from 'sdk';
import { and, eq, gt, inArray, lt, sql } from 'sdk/db';
import { chats, connections, messages, questions, texts } from '../../schema.js';
import { languageOf, t } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';
import { describeBooking, getBooking } from './bookings.js';
import { getChat, waitingChats } from './chats.js';
import { getConnection } from './connections.js';
import { claimJob, dueJobs, finishJob, releaseJob, scheduledSends } from './jobs.js';
import { logError } from './log.js';
import { DELETABLE } from './messages.js';
import { notifyOwner } from './notify.js';
import { isOwner } from './owner.js';
import { updateProfile } from './profile.js';
import { toRequest } from './reply.js';
import { plain } from './rich.js';
import { requireRight } from './rights.js';
import { deleteAsOwner, sendAsOwner } from './send.js';
import { QUESTION_DAYS } from './stats.js';
import { TEXT_DAYS } from './texts.js';
import { formatDate, formatMoment, formatTime, inHours, localTime, nextClock, now, parseClock } from './time.js';

const JOBS_PER_RUN = 20;
const STUCK = 600; // a job still 'running' after this long was cut off
const TOO_LATE = 3600; // a scheduled text may be wrong by then, so the owner decides
const PEOPLE_SHOWN = 10;

/** Runs every minute. One failing part does not stop the others. */
export async function tick() {
  await safely('jobs', runJobs);
  await safely('cleanup', cleanUp);
  const active = await db.select().from(connections).where(eq(connections.enabled, true)).all();
  for (const connection of active.filter((c) => isOwner(c.ownerId))) {
    await safely('reminders', () => remind(connection));
    await safely('summary', () => summarise(connection));
    await safely('profile', () => updateProfile(connection));
  }
}

async function safely(name, work) {
  try {
    await work();
  } catch (error) {
    logError(name, error);
  }
}

// --- jobs -------------------------------------------------------------------
async function runJobs() {
  for (const job of await dueJobs('running', now() - STUCK, JOBS_PER_RUN)) {
    if (job.kind === 'delete') {
      await releaseJob(job); // deleting twice does no harm
      continue;
    }
    await finish(job);
    if (job.kind === 'send') await tell(job, 'schedule_unsure');
  }
  for (const job of await dueJobs('pending', now(), JOBS_PER_RUN)) {
    if (!(await claimJob(job))) continue;
    try {
      await runners[job.kind](job);
    } catch (error) {
      logError(`job ${job.kind}`, error);
      if (job.kind !== 'booking') await tell(job, job.kind === 'send' ? 'schedule_unsure' : 'not_deleted');
    }
    await finish(job);
  }
}

async function finish(job) {
  if (!job.daily) return finishJob(job);
  const timeZone = (await loadSettings(job.ownerId)).get('timezone');
  return finishJob(job, nextClock(localTime(job.runAt, timeZone).minute, now(), timeZone));
}

/** The owner's private chat has their user ID, which also works after the connection ended. */
async function tell(job, key) {
  const chat = await getChat(job.chatId);
  await notifyOwner({ userChatId: job.ownerId }, t(key, { name: chat?.name ?? '', text: plain(job.payload.text ?? '') }));
}

async function runSend(job) {
  const chat = await getChat(job.chatId);
  const connection = chat && (await getConnection(chat.connectionId));
  if (!connection) return tell(job, 'not_sent');
  if (job.payload.unlessAfter && chat.lastInAt > job.payload.unlessAfter) return false; // a follow-up nobody needs now
  if (now() - job.runAt > TOO_LATE) return tell(job, 'schedule_late');
  return sendAsOwner(connection, chat, toRequest({ text: job.payload.text }, {}), { manual: true });
}

async function runDelete(job) {
  const chat = await getChat(job.chatId);
  const connection = chat && (await getConnection(chat.connectionId));
  const allowed = connection && (await requireRight(connection, 'can_delete_all_messages'));
  if (!allowed || !(await deleteAsOwner(connection, chat, [job.payload.messageId]))) await tell(job, 'not_deleted');
}

async function runBooking(job) {
  const booking = await getBooking(job.ownerId, job.payload.bookingId);
  if (booking?.status !== 'booked' || booking.startsAt <= now()) return;
  const chat = await getChat(job.chatId);
  const connection = chat && (await getConnection(chat.connectionId));
  if (!connection) return;
  const settings = await loadSettings(job.ownerId, chat);
  const text = describeBooking(booking, settings.get('timezone'));
  await notifyOwner(connection, t('booking_soon', { booking: text, name: chat.name }));
  await sendAsOwner(connection, chat, { method: 'sendMessage', params: { text: t('booking_reminder', { booking: text }, languageOf(settings, chat)) } });
}
const runners = { send: runSend, delete: runDelete, booking: runBooking };

// --- reminders and the daily summary ----------------------------------------
function describe(people, timeZone) {
  const lines = people.slice(0, PEOPLE_SHOWN).map((chat) => `- ${chat.name}, ${t('since', { time: formatMoment(chat.waitingSince, timeZone) })}`);
  if (people.length > PEOPLE_SHOWN) lines.push(t('and_more', { count: people.length - PEOPLE_SHOWN }));
  return lines.join('\n');
}
const panels = (people) => ({
  reply_markup: { inline_keyboard: people.slice(0, PEOPLE_SHOWN).map((chat) => [{ text: chat.name.slice(0, 40), callback_data: `chat:${chat.id}:panel` }]) },
});

async function remind(connection) {
  const settings = await loadSettings(connection.ownerId);
  const [timeZone, schedule] = [settings.get('timezone'), settings.get('reminders.schedule')];
  if (!settings.get('reminders.enabled') || (schedule && !inHours(now(), timeZone, schedule))) return;
  const people = (await waitingChats(connection, now() - settings.get('reminders.hours') * 3600)).filter((chat) => !chat.reminded);
  if (!people.length) return;
  if (!(await notifyOwner(connection, t('reminder', { people: describe(people, timeZone) }), panels(people)))) return;
  await db.update(chats).set({ reminded: true }).where(inArray(chats.id, people.map((chat) => chat.id))).run();
}

async function summarise(connection) {
  const settings = await loadSettings(connection.ownerId);
  const timeZone = settings.get('timezone');
  const late = parseClock(formatTime(now(), timeZone)) - parseClock(settings.get('summary.time'));
  // An hour of margin, because a skipped minute is not made up for.
  if (!settings.get('summary.enabled') || late < 0 || late >= 60) return;
  const mark = `summary:${connection.ownerId}:${formatDate(now(), timeZone)}`;
  if (!(await kv.add(mark, 1, { ttl: 2 * 86400 }))) return;

  const day = now() - 86400;
  const newPeople = await db.select().from(chats)
    .where(and(eq(chats.connectionId, connection.id), gt(chats.firstSeenAt, day), eq(chats.ignored, false))).limit(100).all();
  const waiting = await waitingChats(connection, now());
  const planned = (await scheduledSends(connection.ownerId)).filter((job) => job.runAt < now() + 86400);
  const lines = [
    newPeople.length && t('summary_new', { count: newPeople.length, names: newPeople.slice(0, PEOPLE_SHOWN).map((chat) => chat.name).join(', ') }),
    waiting.length && t('summary_waiting', { people: describe(waiting, timeZone) }),
    planned.length && t('summary_planned', { count: planned.length }),
  ].filter(Boolean);
  if (!lines.length) return;
  if (!(await notifyOwner(connection, [t('summary_title'), ...lines].join('\n\n'), panels(waiting)))) await kv.delete(mark);
}

// --- retention --------------------------------------------------------------
async function cleanUp() {
  await db.delete(messages).where(lt(messages.sentAt, now() - DELETABLE)).run();
  await db.delete(texts).where(lt(texts.sentAt, now() - TEXT_DAYS * 86400)).run();
  await db.delete(questions).where(lt(questions.askedAt, now() - QUESTION_DAYS * 86400)).run();
  for (const { id, ownerId } of await db.select().from(connections).all()) {
    const settings = await loadSettings(ownerId);
    const before = (name) => now() - settings.get(name) * 86400;
    const oldest = new Date(before('stats.days') * 1000).toISOString().slice(0, 10).replaceAll('-', '');
    await db.run(sql`DELETE FROM stats WHERE owner_id = ${ownerId} AND day < ${Number(oldest)}`);
    const theirs = sql`chat_id IN (SELECT id FROM chats WHERE connection_id = ${id})`;
    await db.run(sql`DELETE FROM name_history WHERE replaced_at < ${before('history.days')} AND ${theirs}`);
    await db.run(sql`DELETE FROM log_entries WHERE sent_at < ${before('log.retention_days')} AND ${theirs}`);
  }
}
