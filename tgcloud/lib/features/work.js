import { ask, startFlow } from '../core/flow.js';
import { itemsMenu } from '../core/shop.js';
import { t } from '../locales/index.js';
import { number, optionalText, week, words } from '../settings/types.js';
import { forms as formList, items, services } from '../settings/work.js';
import { isWord } from './normalize.js';

const rights = ['can_reply'];
const field = (name, type, extra) => ({ name, type, ...extra });
const ENQUIRY = { id: 'enquiry', title: 'Enquiry', words: ['enquiry', 'inquiry'], fields: [field('name', 'text'), field('about', 'text')] };
const LEAD = {
  id: 'lead', title: 'Request', words: ['quote', 'enquiry', 'inquiry'],
  fields: [field('name', 'text'), field('phone', 'phone', { optional: true }), field('about', 'text')],
};

/** Someone wants a person instead of the bot. */
export const human = {
  id: 'human',
  rights,
  settings: {
    words: words(['human', 'talk to a human', 'talk to a person', 'agent']),
    text: optionalText(1000, { template: 'human_reply' }),
    pause_minutes: number(5, 10080, 240),
  },
  async watch({ chat, message, settings, lang, ts, notify }) {
    if (chat.pausedUntil > ts || !isWord(message, settings.get('human.words'))) return null;
    const button = (action) => [{ text: t(`button_${action}`), callback_data: `chat:${chat.id}:${action}` }];
    await notify(t('human_request', { name: chat.name }), { reply_markup: { inline_keyboard: [button('resume'), button('panel')] } });
    return {
      reply: { text: settings.get('human.text') ?? t('human_reply', undefined, lang) },
      after: { pausedUntil: ts + settings.get('human.pause_minutes') * 60, flow: null },
    };
  },
};

export const formPlan = (chat, form, lang) => {
  const flow = startFlow({ kind: 'form', ...form });
  return { reply: ask(chat, flow, lang), after: { flow } };
};

export const forms = {
  id: 'forms',
  automatic: true,
  reachesKnown: true,
  rights,
  commands: ['forms', 'form'],
  preset: { enabled: { default: false, modes: { creator: true, business: true } }, hidden: { default: true, modes: { creator: false, business: false } } },
  settings: { list: formList([ENQUIRY], { creator: [ENQUIRY], business: [LEAD] }) },
  plan({ settings, chat, message, lang }) {
    const form = settings.get('forms.list').find((entry) => isWord(message, entry.words));
    return form ? formPlan(chat, form, lang) : null;
  },
};

export const orders = {
  id: 'orders',
  automatic: true,
  reachesKnown: true,
  rights,
  commands: ['orders', 'catalogue'],
  preset: { enabled: { default: false, modes: { business: true } }, hidden: { default: true, modes: { business: false } } },
  settings: {
    items: items(),
    words: words(['catalogue', 'catalog', 'order', 'price list']),
    text: optionalText(1000, { template: 'catalogue_menu' }),
    statuses: words(['accepted', 'ready', 'done', 'declined']),
  },
  plan({ settings, chat, message, lang }) {
    const reply = isWord(message, settings.get('orders.words')) && itemsMenu(chat, settings, lang);
    return reply ? { reply } : null;
  },
};

export const bookings = {
  id: 'bookings',
  automatic: true,
  reachesKnown: true,
  rights,
  commands: ['bookings', 'book'],
  preset: { enabled: { default: false }, hidden: { default: true, modes: { creator: false, business: false } } },
  settings: {
    services: services(),
    week: week(),
    words: words(['book', 'booking', 'appointment']),
    text: optionalText(1000, { template: 'booking_menu' }),
    notice_hours: number(0, 168, 1),
    days: number(1, 60, 14),
    per_person: number(1, 20, 3),
    reminder_hours: number(0, 48, 2),
  },
  async plan({ settings, message, bookingMenu }) {
    const reply = isWord(message, settings.get('bookings.words')) && (await bookingMenu());
    return reply ? { reply } : null;
  },
};

export const people = {
  id: 'people',
  commands: ['people', 'tag', 'memo', 'stage'],
  settings: { stages: words(['new', 'active', 'waiting', 'closed']) },
};
