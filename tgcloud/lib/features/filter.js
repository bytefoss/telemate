import { join } from '../core/rich.js';
import { t } from '../locales/index.js';
import { optionalText } from '../settings/types.js';
import { welcomeText } from './welcome.js';

const button = (chat, action) => ({ text: t(`button_${action}`), callback_data: `chat:${chat.id}:${action}` });

/** Asks strangers who they are, then lets the owner decide. */
export default {
  id: 'filter',
  automatic: true,
  strangers: true,
  rights: ['can_reply'],
  preset: { enabled: { modes: { business: false } } },
  settings: {
    text: optionalText(2000, { template: 'filter_question' }),
    thanks: optionalText(2000, { template: 'filter_thanks' }),
  },
  async watch({ chat, message, settings, lang, notify, update }) {
    if (chat.filter !== 'asked') return null;
    const text = (message.text ?? message.caption ?? t('no_text')).slice(0, 3000);
    const delivered = await notify(t('filter_summary', { name: chat.name, username: chat.username ? ` (@${chat.username})` : '', text }), {
      reply_markup: { inline_keyboard: ['allow', 'mute', 'ignore'].map((action) => [button(chat, action)]) },
    });
    if (!delivered) return null; // stays 'asked', so the next message is passed on
    await update({ filter: 'answered' });
    return { reply: { text: settings.get('filter.thanks') ?? t('filter_thanks', undefined, lang) } };
  },
  plan({ chat, isNew, settings, lang, ts, applies }) {
    if (chat.filter || (chat.approvedUntil ?? 0) > ts) return null;
    const question = settings.get('filter.text') ?? t('filter_question', undefined, lang);
    const greeting = isNew && applies('welcome') && welcomeText(settings, lang);
    return { reply: { text: join(greeting, question) }, after: { filter: 'asked' } };
  },
};
