import { list, message, words } from './types.js';

// Checks for forms, catalogue items and services.
const FIELD_TYPES = ['text', 'number', 'phone', 'email', 'date', 'choice'];
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v, max) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
const maybe = (v, max) => v === undefined || isText(v, max);
const messageProblem = (v, max) => (v === undefined ? null : message(max)(v));
const isSlug = (v) => typeof v === 'string' && /^[a-z0-9_-]{1,32}$/.test(v);

function fieldProblem(field) {
  if (!isObject(field) || !isSlug(field.name)) return 'needs a name of small letters, digits, _ and -';
  if (!FIELD_TYPES.includes(field.type)) return `type must be one of: ${FIELD_TYPES.join(', ')}`;
  if (messageProblem(field.question, 500)) return `question ${messageProblem(field.question, 500)}`;
  if (field.optional !== undefined && typeof field.optional !== 'boolean') return 'optional must be true or false';
  const { options } = field;
  if (field.type === 'choice' && !(Array.isArray(options) && options.length > 1 && options.length <= 20 && options.every((o) => isText(o, 60)))) return 'options must be 2-20 texts';
  return null;
}
function formProblem(form) {
  if (!isObject(form) || !isSlug(form.id)) return 'needs an id of small letters, digits, _ and -';
  if (!isText(form.title, 60)) return 'title must be text of 1-60 characters';
  if (!Array.isArray(form.words) || words([]).check(form.words)) return `words ${words([]).check(form.words) ?? 'must be a list'}`;
  if (messageProblem(form.thanks, 1000)) return `thanks ${messageProblem(form.thanks, 1000)}`;
  if (!Array.isArray(form.fields) || !form.fields.length || form.fields.length > 10) return 'fields must be a list of 1-10';
  for (const [i, field] of form.fields.entries()) if (fieldProblem(field)) return `field ${i + 1}: ${fieldProblem(field)}`;
  return null;
}
function itemProblem(item) {
  if (!isObject(item) || !isText(item.name, 60)) return 'needs a name of 1-60 characters';
  if (!maybe(item.price, 30)) return 'price must be text of 1-30 characters, such as "₹500"';
  if (messageProblem(item.description, 800)) return `description ${messageProblem(item.description, 800)}`;
  return maybe(item.photo, 2000) ? null : 'photo must be a public URL or a Telegram file_id';
}
function serviceProblem(service) {
  if (!isObject(service) || !isText(service.name, 60)) return 'needs a name of 1-60 characters';
  if (!maybe(service.price, 30)) return 'price must be text of 1-30 characters';
  return Number.isInteger(service.minutes) && service.minutes >= 5 && service.minutes <= 1440 ? null : 'minutes must be a whole number from 5 to 1440';
}

const listOf = (what, problem, max) => (value) => {
  if (!Array.isArray(value) || value.length > max) return `must be a list of up to ${max}`;
  for (const [i, entry] of value.entries()) if (problem(entry)) return `${what} ${i + 1}: ${problem(entry)}`;
  return null;
};
const checkForms = (value) => listOf('form', formProblem, 20)(value)
  ?? (new Set(value.map((form) => form.id)).size < value.length ? 'every form needs its own id' : null);

export const forms = (value, modes) => ({ ...list(value, checkForms), modes });
export const items = () => list([], listOf('item', itemProblem, 200));
export const services = () => list([], listOf('service', serviceProblem, 30));
