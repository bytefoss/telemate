import { t } from '../locales/index.js';

export default {
  id: 'welcome',
  plan({ settings, chat, isNew }) {
    if (!isNew || (chat.known && settings.get('welcome.audience') === 'strangers')) return null;
    return { reply: { text: settings.get('welcome.text') ?? t('welcome') } };
  },
};
