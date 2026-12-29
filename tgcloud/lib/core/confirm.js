import { kv } from 'sdk';
import { t } from '../locales/index.js';

const SECONDS = 600;
const keyOf = (ownerId) => `ask:${ownerId}`;

/**
 * A page that asks the owner before something is deleted, transferred or spent.
 * `action` names an entry in lib/ui/confirm.js, which gets `data` once the owner agreed.
 * A new question replaces the last one.
 */
export async function confirm(ownerId, { text, yes, action, data = {} }) {
  const token = Math.random().toString(36).slice(2, 12);
  await kv.set(keyOf(ownerId), { token, action, data }, { ttl: SECONDS });
  const row = (label, answer) => [{ text: label, callback_data: `ask:${answer}:${token}` }];
  return { text, reply_markup: { inline_keyboard: [row(yes, 'yes'), row(t('button_cancel_ask'), 'no')] } };
}

/** The question with this token, once. Null when it was answered, replaced or is too old. */
export async function takeQuestion(ownerId, token) {
  const question = await kv.get(keyOf(ownerId), { consistent: true });
  return question?.token === token && (await kv.delete(keyOf(ownerId))) ? question : null;
}
