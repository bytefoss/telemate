import { db } from 'sdk';
import { eq } from 'sdk/db';
import { bookings, chats, jobs, logEntries, messages, nameHistory, questions, requests, settings, texts } from '../../schema.js';

const TABLES = [bookings, jobs, logEntries, messages, nameHistory, questions, requests, texts];

/** Deletes everything stored about one person. The chat in Telegram is not touched. */
export async function forgetPerson(chat) {
  for (const table of TABLES) await db.delete(table).where(eq(table.chatId, chat.id)).run();
  await db.delete(settings).where(eq(settings.scope, `chat:${chat.id}`)).run();
  await db.delete(chats).where(eq(chats.id, chat.id)).run(); // last, so an interrupted run can be repeated
}
