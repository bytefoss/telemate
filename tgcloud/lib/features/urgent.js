import { t } from '../locales/index.js';
import { flag, number, words } from '../settings/types.js';
import { normalize } from './normalize.js';

const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const contains = (text, word) => new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escape(normalize(word))}(?![\\p{L}\\p{M}\\p{N}])`, 'u').test(text);

/** Tells the owner at once about messages with an alert word, or everything from chosen people. */
export default {
  id: 'urgent',
  settings: {
    words: words(['urgent', 'emergency', 'asap', 'അടിയന്തരം']),
    everything: flag(false), // meant to be switched on for one person
    cooldown_minutes: number(1, 1440, 10),
  },
  async watch({ chat, message, settings, ts, notify, update }) {
    const text = message.text ?? message.caption ?? '';
    const everything = settings.get('urgent.everything');
    if (!everything && !settings.get('urgent.words').some((word) => contains(normalize(text), word))) return null;
    if (ts - (chat.alertedAt ?? 0) < settings.get('urgent.cooldown_minutes') * 60) return null;
    const vars = { name: chat.name, text: (text || t('no_text')).slice(0, 3000) };
    const delivered = await notify(t(everything ? 'alert_person' : 'alert_urgent', vars), {
      reply_markup: { inline_keyboard: [[{ text: t('button_panel'), callback_data: `chat:${chat.id}:panel` }]] },
    });
    if (delivered) await update({ alertedAt: ts });
    return null;
  },
};
