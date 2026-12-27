import { t } from '../locales/index.js';

function defaultText(away) {
  return [t('away'), away.reason && t('away_reason'), away.until && t('away_until')].filter(Boolean).join('\n');
}

export default {
  id: 'away',
  reachesKnown: true,
  plan({ settings, state: { away }, chat }) {
    if (!away) return null;
    return {
      reply: { text: settings.get('away.text') ?? defaultText(away) },
      // `since` is part of the key, so a new away period starts fresh.
      cooldown: { key: `cooldown:away:${chat.id}:${away.since}`, seconds: settings.get('away.cooldown_minutes') * 60 },
    };
  },
};
