import { t } from '../locales/index.js';
import { optionalText } from '../settings/types.js';

export default {
  id: 'welcome',
  automatic: true,
  rights: ['can_reply'],
  preset: { audience: { default: 'strangers', modes: { creator: 'everyone', business: 'everyone' } } },
  settings: {
    text: optionalText(4000, { template: 'welcome' }),
  },
  plan: ({ settings, isNew }) => (isNew ? { reply: { text: settings.get('welcome.text') ?? t('welcome') } } : null),
};
