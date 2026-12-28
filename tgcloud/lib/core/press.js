import { kv } from 'sdk';
import { languageOf } from '../locales/index.js';
import { loadSettings } from '../settings/index.js';
import { isPaused } from './autoreply.js';
import { book, bookingMenu, confirmPage, daysPage, timesPage, unbook } from './bookings.js';
import { getChat, updateChat } from './chats.js';
import { getConnection } from './connections.js';
import { toRequest, variables } from './reply.js';
import { sendAsOwner } from './send.js';
import { itemPage, itemsMenu, orderPlan } from './shop.js';
import { getState } from './state.js';
import { continueFlow } from './work.js';

const PRESSES_PER_HOUR = 120;

// Pages replace the message with the button. A step of a form is a new message.
const page = (reply) => reply && { reply, edit: true };
const itemAt = ({ settings }, index) => settings.get('orders.items')[index];
const actions = {
  f: { run: (context, step, action, index) => continueFlow(context, { step: Number(step), action, index: Number(index) }) },
  items: { feature: 'orders', run: ({ chat, settings, lang }) => page(itemsMenu(chat, settings, lang)) },
  item: { feature: 'orders', run: (c, i) => itemAt(c, i) && page(itemPage(c.chat, itemAt(c, i), i, c.lang)) },
  order: { feature: 'orders', run: (c, i) => itemAt(c, i) && orderPlan(c.chat, itemAt(c, i), c.lang) },
  services: { feature: 'bookings', run: async (c) => page(await bookingMenu(c)) },
  svc: { feature: 'bookings', run: async (c, i) => page(await daysPage(c, i)) },
  day: { feature: 'bookings', run: async (c, i, day) => page(await timesPage(c, i, Number(day))) },
  slot: { feature: 'bookings', run: (c, i, at) => page(confirmPage(c, i, Number(at))) },
  book: { feature: 'bookings', run: async (c, i, at) => page(await book(c, i, Number(at))) },
  unbook: { feature: 'bookings', run: async (c, id) => page(await unbook(c, Number(id))) },
};

/** Someone pressed a button of a form, the catalogue or the bookings: go:<chats.id>:<action>:… */
export async function onPersonPress(from, data, message) {
  const [id, name, ...args] = data.split(':');
  if (!Object.hasOwn(actions, name ?? '') || !args.every((arg) => /^\w+$/.test(arg))) return;
  const chat = await getChat(Number(id));
  if (chat?.chatId !== from.id || chat.ignored) return;
  const connection = await getConnection(chat.connectionId);
  if (!connection) return;
  const settings = await loadSettings(connection.ownerId, chat);
  const state = await getState(connection.ownerId);
  const { feature, run } = actions[name];
  if (isPaused(chat, settings, state) || (feature && !settings.get(`${feature}.enabled`))) return;
  if ((await kv.incr(`presses:${chat.id}`, 1, { ttl: 3600 })) > PRESSES_PER_HOUR) return;

  if (name !== 'f' && args[0] !== undefined && !/^\d+$/.test(args[0])) return;
  const plan = await run({ connection, chat, settings, lang: languageOf(settings, chat) }, ...args);
  if (!plan) return;
  const vars = variables({ connection, message: { chat: from }, settings, state });
  const sent = await sendAsOwner(connection, chat, toRequest(plan.reply, vars), { edit: plan.edit ? message?.message_id : undefined });
  if (sent && plan.after) await updateChat(chat, plan.after);
}
