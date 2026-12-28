import { en } from './en.js';
import { ml } from './ml.js';

const locales = { en, ml };
export const LANGUAGES = Object.keys(locales);

/** Replaces {name} once per variable. Values are never scanned again; unknown names stay as typed. */
export const fill = (template, vars) =>
  template.replace(/\{(\w+)\}/g, (whole, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : whole));

export const has = (key) => Object.hasOwn(en, key);

/** English is complete. Other languages hold the texts people see, and fall back to English. */
export const t = (key, vars = {}, lang = 'en') => fill(locales[lang][key] ?? en[key], vars);

/** What to write to a person in: the owner's choice, otherwise their Telegram language. */
export function languageOf(settings, chat) {
  const chosen = settings.get('language');
  if (chosen !== 'auto') return chosen;
  const code = chat?.languageCode?.toLowerCase().split('-')[0];
  return Object.hasOwn(locales, code ?? '') ? code : 'en';
}
