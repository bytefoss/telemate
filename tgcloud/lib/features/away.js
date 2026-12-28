import { t } from '../locales/index.js';
import { number, optionalText, statuses } from '../settings/types.js';

function defaultText(away, lang) {
  return [t('away', undefined, lang), away.reason && t('away_reason', undefined, lang), away.until && t('away_until', undefined, lang)].filter(Boolean).join('\n');
}

export default {
  id: 'away',
  automatic: true,
  reachesKnown: true, // even when auto_reply.known is off
  rights: ['can_reply'],
  settings: {
    text: optionalText(4000, { template: 'away' }),
    cooldown_minutes: number(1, 43200, 360),
    statuses: statuses({ sleeping: '8h', driving: '1h', 'in class': '1h' }),
  },
  plan({ settings, state: { away }, chat, lang }) {
    if (!away) return null;
    return {
      reply: { text: settings.get('away.text') ?? defaultText(away, lang) },
      // `since` is part of the key, so a new away period starts fresh.
      cooldown: { key: `cooldown:away:${chat.id}:${away.since}`, seconds: settings.get('away.cooldown_minutes') * 60 },
    };
  },
};
