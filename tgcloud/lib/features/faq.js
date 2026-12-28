import { t } from '../locales/index.js';
import { optionalText, words } from '../settings/types.js';
import { normalize } from './normalize.js';

const MAX_BUTTONS = 30;

export default {
  id: 'faq',
  automatic: true,
  rights: ['can_reply'],
  settings: {
    words: words(['faq', 'help', 'menu']),
    text: optionalText(1000, { template: 'faq_menu' }),
  },
  /** Shows the menu for a menu word, or answers directly when someone types the name of an answer. */
  async plan({ settings, message, chat, lang, findNotes }) {
    const text = normalize(message.text ?? '');
    if (!text || text.length > 50) return null;
    const answers = (await findNotes()).filter((note) => note.faq);
    const exact = answers.find((note) => note.name === text);
    if (exact) return { reply: exact.reply };
    if (!answers.length || !settings.get('faq.words').some((word) => normalize(word) === text)) return null;
    return {
      reply: {
        text: settings.get('faq.text') ?? t('faq_menu', undefined, lang),
        buttons: answers.slice(0, MAX_BUTTONS).map(({ id, name }) => [{ text: name, callback_data: `faq:${chat.id}:${id}` }]),
      },
    };
  },
};
