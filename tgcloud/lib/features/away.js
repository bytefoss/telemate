import { t } from '../locales/index.js';
import { number, optionalText } from '../settings/types.js';

function defaultText(away) {
  return [t('away'), away.reason && t('away_reason'), away.until && t('away_until')].filter(Boolean).join('\n');
}

export default {
  id: 'away',
  automatic: true,
  reachesKnown: true, // even when auto_reply.known is off
  rights: ['can_reply'],
  settings: {
    text: optionalText(4000, { template: 'away' }),
    cooldown_minutes: number(1, 43200, 360),
  },
  plan({ settings, state: { away }, chat }) {
    if (!away) return null;
    return {
      reply: { text: settings.get('away.text') ?? defaultText(away) },
      // `since` is part of the key, so a new away period starts fresh.
      cooldown: { key: `cooldown:away:${chat.id}:${away.since}`, seconds: settings.get('away.cooldown_minutes') * 60 },
    };
  },
};
