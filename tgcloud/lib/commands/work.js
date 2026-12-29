import { bookingMenu } from '../core/bookings.js';
import { updateChat } from '../core/chats.js';
import { addJob } from '../core/jobs.js';
import { formatted } from '../core/rich.js';
import { itemsMenu } from '../core/shop.js';
import { formatMoment, now, parseWhen } from '../core/time.js';
import { formPlan } from '../features/work.js';
import { languageOf, t } from '../locales/index.js';
import { bookingsPage, peoplePage, requestsPage } from '../ui/work.js';

// --- lists in the bot chat ----------------------------------------------------
export const people = { name: 'people', where: 'bot', run: ({ connection, args }) => peoplePage(connection, args) };
export const orders = { name: 'orders', where: 'bot', run: ({ ownerId }) => requestsPage(ownerId, 'order') };
export const forms = { name: 'forms', where: 'bot', run: ({ ownerId }) => requestsPage(ownerId, 'form') };
export const bookings = { name: 'bookings', where: 'bot', run: ({ ownerId }) => bookingsPage(ownerId) };

// --- sent into a chat -----------------------------------------------------------
const sends = { target: 'required', sends: true };
export const form = {
  ...sends, name: 'form',
  run({ chat, args, settings }) {
    const list = settings.get('forms.list');
    const found = args ? list.find((entry) => entry.id === args.toLowerCase()) : list[0];
    return found ? formPlan(chat, found, languageOf(settings, chat)) : { error: t('no_form', { forms: list.map((entry) => entry.id).join(', ') }) };
  },
};
export const catalogue = {
  ...sends, name: 'catalogue',
  run({ chat, settings }) {
    const reply = itemsMenu(chat, settings, languageOf(settings, chat));
    return reply ? { reply } : { error: t('no_items') };
  },
};
export const book = {
  ...sends, name: 'book',
  async run({ connection, chat, settings }) {
    const reply = await bookingMenu({ connection, chat, settings, lang: languageOf(settings, chat) });
    return reply ? { reply } : { error: t('no_services') };
  },
};

// --- records --------------------------------------------------------------------
const record = { target: 'required', quiet: true };
export const tag = {
  ...record, name: 'tag',
  async run({ chat, args, usage }) {
    const words = args.toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (!words.length || words.some((word) => word.length > 31)) return { error: usage };
    const tags = new Set(chat.tags ?? []);
    for (const word of words) if (word.startsWith('-')) tags.delete(word.slice(1)); else tags.add(word);
    const kept = [...tags].slice(0, 20);
    await updateChat(chat, { tags: kept });
    return { text: t('tags_now', { name: chat.name, tags: kept.join(', ') || t('empty') }) };
  },
};
export const memo = {
  ...record, name: 'memo',
  async run({ chat, args }) {
    if (!args) return { text: chat.memo ?? t('no_memo', { name: chat.name }) };
    const text = args.toLowerCase() === 'clear' ? null : args.slice(0, 2000);
    await updateChat(chat, { memo: text });
    return { text: t(text ? 'memo_saved' : 'memo_cleared', { name: chat.name }) };
  },
};
export const stage = {
  ...record, name: 'stage',
  async run({ chat, args, settings }) {
    const stages = settings.get('people.stages');
    const found = stages.find((entry) => entry.toLowerCase() === args.toLowerCase());
    if (!found) return { error: t('no_stage', { stages: stages.join(', ') }) };
    await updateChat(chat, { stage: found });
    return { text: t('stage_now', { name: chat.name, stage: found }) };
  },
};

export const followup = {
  ...record, name: 'followup',
  async run({ ownerId, chat, args, message, settings, usage }) {
    const plan = parseWhen(args, now(), settings.get('timezone'));
    if (!plan || plan.daily || plan.text.length > 4096) return { error: usage };
    await addJob({ ownerId, chatId: chat.id, kind: 'send', runAt: plan.runAt, payload: { text: formatted(message, args, plan.text), unlessAfter: now() } });
    return { text: t('followup_planned', { name: chat.name, time: formatMoment(plan.runAt, settings.get('timezone')) }) };
  },
};
