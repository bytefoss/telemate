import { t } from '../locales/index.js';
import { ask, goButton, startFlow } from './flow.js';
import { join } from './rich.js';

const MAX_BUTTONS = 40;
const titleOf = ({ name, price }) => [name, price].filter(Boolean).join(', ');

export function itemsMenu(chat, settings, lang) {
  const items = settings.get('orders.items').slice(0, MAX_BUTTONS);
  if (!items.length) return null;
  return {
    text: settings.get('orders.text') ?? t('catalogue_menu', {}, lang),
    buttons: items.map((item, i) => [goButton(chat, titleOf(item), 'item', i)]),
  };
}

export function itemPage(chat, item, index, lang) {
  return {
    text: join(titleOf(item), item.description),
    ...(item.photo && { media: { type: 'photo', file: item.photo } }),
    buttons: [[goButton(chat, t('button_order', {}, lang), 'order', index)], [goButton(chat, t('button_back', {}, lang), 'items')]],
  };
}

export function orderPlan(chat, item, lang) {
  const flow = startFlow({
    kind: 'order', title: titleOf(item),
    fields: [{ name: 'quantity', type: 'number', min: 1, max: 99 }, { name: 'note', type: 'text', optional: true }],
  });
  return { reply: ask(chat, flow, lang), after: { flow } };
}
