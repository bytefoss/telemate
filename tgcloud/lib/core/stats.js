import { db } from 'sdk';
import { and, desc, eq, gte, inArray, sql } from 'sdk/db';
import { chats, questions, stats } from '../../schema.js';
import { loadSettings } from '../settings/index.js';
import { logError } from './log.js';
import { localTime, now } from './time.js';

export const QUESTION_DAYS = 30;
const dayOf = ({ year, month, day }) => year * 10000 + month * 100 + day; // 20270104

/** Adds to today's numbers. Holds no message text. Never throws: nothing may depend on it. */
export async function count(ownerId, settings, name, amount = 1) {
  try {
    if (!settings.get('stats.enabled')) return;
    const day = dayOf(localTime(now(), settings.get('timezone')));
    await db.insert(stats).values({ key: `${ownerId}/${day}/${name}`, ownerId, day, name, amount })
      .onConflictDoUpdate({ target: stats.key, set: { amount: sql`${stats.amount} + ${amount}` } }).run();
  } catch (error) {
    logError('stats', error);
  }
}

/** Keeps a question nobody but the owner can answer, so they can add the answer. */
export async function rememberQuestion(ownerId, chat, settings, text) {
  if (settings.get('stats.enabled')) await db.insert(questions).values({ ownerId, chatId: chat.id, text: text.slice(0, 500), askedAt: now() }).run();
}

async function unanswered(ownerId) {
  const list = await db.select().from(questions).where(eq(questions.ownerId, ownerId)).orderBy(desc(questions.id)).limit(30).all();
  const people = list.length ? await db.select().from(chats).where(inArray(chats.id, [...new Set(list.map(({ chatId }) => chatId))])).all() : [];
  const names = new Map(people.map((chat) => [chat.id, chat.name]));
  return list.filter(({ chatId }) => names.has(chatId)).map(({ id, chatId, text, askedAt }) => ({ id, chatId, person: names.get(chatId), text, askedAt }));
}

/** The last `days` days, today included. */
export async function report(ownerId, days) {
  const today = localTime(now(), (await loadSettings(ownerId)).get('timezone'));
  const list = Array.from({ length: days }, (_, i) => new Date(Date.UTC(today.year, today.month - 1, today.day - days + 1 + i)));
  const rows = await db.select().from(stats).where(and(eq(stats.ownerId, ownerId), gte(stats.day, Number(list[0].toISOString().slice(0, 10).replaceAll('-', ''))))).all();
  const total = (name, day) => rows.filter((row) => row.name === name && (!day || row.day === day)).reduce((sum, row) => sum + row.amount, 0);
  const top = (prefix) => {
    const sums = {};
    for (const { name, amount } of rows) if (name.startsWith(prefix)) sums[name.slice(prefix.length)] = (sums[name.slice(prefix.length)] ?? 0) + amount;
    return Object.entries(sums).map(([name, amount]) => ({ name, count: amount })).sort((a, b) => b.count - a.count).slice(0, 10);
  };
  const answered = total('answered');
  return {
    messages: total('messages'), people: total('people'), replies: total('replies'),
    responseSeconds: answered ? Math.round(total('answer_seconds') / answered) : null,
    rules: top('rule:'), features: top('feature:'),
    byDay: list.map((date) => {
      const day = Number(date.toISOString().slice(0, 10).replaceAll('-', ''));
      return { date: date.toISOString().slice(0, 10), messages: total('messages', day), people: total('people', day), replies: total('replies', day) };
    }),
    unanswered: await unanswered(ownerId),
  };
}
