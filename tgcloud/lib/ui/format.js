import { featureOf } from '../features/index.js';
import { has, t } from '../locales/index.js';
import { definitions } from '../settings/definitions.js';

export const button = (text, data) => ({ text, callback_data: `menu:${data}` });
export const page = (text, rows) => ({ text, reply_markup: { inline_keyboard: rows } });
export const backTo = (data) => [button(t('button_back'), data)];
export const shorten = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** "Welcome message: Who gets it", or only the last part when `short`. */
export function settingLabel(name, { short = false } = {}) {
  const feature = featureOf(name);
  const label = t(has(`setting.${name}`) ? `setting.${name}` : `setting.*.${name.split('.').pop()}`);
  return feature && !short ? `${t(`feature.${feature.id}.name`)}: ${label}` : label;
}

export function formatValue(name, value) {
  if (value === null) return t('not_set');
  switch (definitions[name].type) {
    case 'flag': return t(value ? 'on' : 'off');
    case 'choice': return t(`choice.${value}`);
    case 'hours': return `${value.from}-${value.to}`;
    case 'words': return value.length ? value.join(', ') : t('empty');
    case 'list': return Object.keys(value).length ? JSON.stringify(value) : t('empty');
    default: return String(value);
  }
}
