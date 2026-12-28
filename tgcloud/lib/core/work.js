import { db, kv } from 'sdk';
import { and, desc, eq } from 'sdk/db';
import { requests } from '../../schema.js';
import { t } from '../locales/index.js';
import { activeFlow, advance, answersOf } from './flow.js';
import { notifyOwner } from './notify.js';
import { now } from './time.js';

/** Forms people sent ('form') and orders ('order'). */
export const findRequests = (ownerId, kind) => db.select().from(requests)
  .where(and(eq(requests.ownerId, ownerId), eq(requests.kind, kind))).orderBy(desc(requests.id)).limit(30).all();
export const getRequest = (ownerId, id) => db.select().from(requests).where(and(eq(requests.id, id), eq(requests.ownerId, ownerId))).get();
export const setRequestStatus = (request, status) => db.update(requests).set({ status }).where(eq(requests.id, request.id)).run();

export const describeAnswers = (answers) => answers.map(([question, answer]) => `${question}\n${answer}`).join('\n\n');

async function submit({ connection, chat }, flow, lang) {
  // Two quick taps on Send must not make two orders.
  if (!(await kv.add(`submit:${chat.id}:${flow.until}`, 1, { ttl: 86400 }))) return null;
  const [request] = await db.insert(requests).values({
    ownerId: connection.ownerId, chatId: chat.id, kind: flow.kind, title: flow.title, answers: answersOf(flow, lang), createdAt: now(),
  }).returning();
  await notifyOwner(connection, t('request_new', { id: request.id, title: flow.title, name: chat.name, answers: describeAnswers(request.answers) }), {
    reply_markup: { inline_keyboard: [
      [{ text: t('button_open'), callback_data: `menu:request:${request.id}` }], [{ text: t('button_panel'), callback_data: `chat:${chat.id}:panel` }],
    ] },
  });
  return { reply: { text: flow.thanks ?? t('form_thanks', {}, lang) }, after: { flow: null } };
}

/** Takes an answer in the form or order this person is filling in. Null when there is none. */
export async function continueFlow(context, input) {
  const { chat, lang } = context;
  const flow = activeFlow(chat);
  const result = flow && advance(chat, flow, input, lang);
  if (!result) return null;
  if (result.cancelled) return { reply: { text: t('form_cancelled', {}, lang) }, after: { flow: null } };
  if (result.submitted) return submit(context, flow, lang);
  return { reply: result.reply, after: { flow: result.flow } };
}
