import { has, t } from '../locales/index.js';
import { normalize } from '../features/normalize.js';
import { join, plain } from './rich.js';
import { now, parseDate } from './time.js';

/*
 * A flow asks one person a few questions, one message at a time, and ends with a summary to
 * confirm. It is stored in chats.flow with its own copy of the fields, so changed settings do
 * not disturb it. This file only works out what to say; lib/core/work.js saves and sends.
 */
const LIFETIME = 86400;

export const startFlow = ({ kind, title, fields, thanks }) =>
  ({ kind, title, fields, thanks, step: 0, answers: [], until: now() + LIFETIME });
export const activeFlow = (chat) => (chat.flow && chat.flow.until > now() ? chat.flow : null);

/** Buttons for the other person. lib/core/press.js handles them. */
export const goButton = (chat, text, ...parts) => ({ text, callback_data: `go:${chat.id}:${parts.join(':')}` });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s().-]{6,24}$/;

/** The cleaned answer to a field, or null when it does not fit. */
export function readField({ type, min = 0, max = 1e9, options }, input) {
  const text = (input ?? '').trim();
  if (!text || text.length > 1000) return null;
  if (type === 'number') return /^\d{1,10}$/.test(text) && Number(text) >= min && Number(text) <= max ? String(Number(text)) : null;
  if (type === 'email') return EMAIL.test(text) ? text : null;
  if (type === 'phone') return PHONE.test(text) && text.replace(/\D/g, '').length >= 6 ? text : null;
  if (type === 'date') {
    const [, day, month, year] = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(text) ?? [];
    const date = day ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : text;
    return parseDate(date) && date;
  }
  if (type === 'choice') return options.find((option) => normalize(option) === normalize(text)) ?? null;
  return text;
}

const questionOf = ({ name, question }, lang) => question ?? (has(`field.${name}`) ? t(`field.${name}`, {}, lang) : name);

/** Pairs of question and answer. Skipped ones are left out. */
export const answersOf = ({ fields, answers }, lang) =>
  fields.map((field, i) => [plain(questionOf(field, lang)), answers[i]]).filter(([, answer]) => answer != null);

/** The message for the current step. */
export function ask(chat, flow, lang) {
  const field = flow.fields[flow.step];
  const button = (key, action) => goButton(chat, t(key, {}, lang), 'f', flow.step, action);
  const cancel = [button('button_form_cancel', 'cancel')];
  if (!field) {
    const lines = answersOf(flow, lang).map(([question, answer]) => `${question}\n${answer}`).join('\n\n');
    return { text: t('form_confirm', { title: flow.title, answers: lines }, lang), buttons: [[button('button_form_send', 'send')], cancel] };
  }
  const options = (field.options ?? []).map((option, i) => [goButton(chat, option, 'f', flow.step, 'pick', i)]);
  return { text: questionOf(field, lang), buttons: [...options, ...(field.optional ? [[button('button_form_skip', 'skip')]] : []), cancel] };
}

/**
 * What an answer leads to: { cancelled }, { submitted } or { flow, reply }; null for a button
 * that does not belong to this step. `input` is { text } or { step, action, index }.
 */
export function advance(chat, flow, input, lang) {
  const { step, action, index, text } = input;
  if (action && step !== flow.step) return null;
  const words = ['cancel', '/cancel', t('button_form_cancel', {}, lang)].map(normalize);
  if (action === 'cancel' || (text && words.includes(normalize(text)))) return { cancelled: true };

  const field = flow.fields[flow.step];
  if (!field) {
    if (action === 'send' || (text && normalize(text) === normalize(t('button_form_send', {}, lang)))) return { submitted: true };
    return action ? null : { flow, reply: ask(chat, flow, lang) };
  }
  let answer;
  if (action === 'skip') answer = null;
  else if (action === 'pick') answer = field.options?.[index];
  else if (!action) answer = readField(field, text) ?? undefined;
  if (answer === undefined || (answer === null && !field.optional)) {
    if (action) return null;
    const { text: question, buttons } = ask(chat, flow, lang);
    return { flow, reply: { text: join(t(`form_bad_${field.type}`, { min: field.min, max: field.max }, lang), question), buttons } };
  }
  const next = { ...flow, step: flow.step + 1, answers: [...flow.answers, answer] };
  return { flow: next, reply: ask(chat, next, lang) };
}
