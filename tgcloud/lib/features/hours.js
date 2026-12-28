import { isOpen, nextOpening, openingPlan } from '../core/hours.js';
import { formatMoment, MAX_DURATION } from '../core/time.js';
import { t } from '../locales/index.js';
import { holidays, optionalText, week } from '../settings/types.js';

export default {
  id: 'hours',
  automatic: true,
  reachesKnown: true,
  rights: ['can_reply'],
  settings: {
    week: week(),
    holidays: holidays(),
    text: optionalText(4000, { template: 'closed' }),
  },
  plan({ settings, chat, ts, lang }) {
    const plan = openingPlan(settings);
    if (!plan || isOpen(plan, ts)) return null;
    const next = nextOpening(plan, ts);
    const text = settings.get('hours.text') ?? [t('closed', undefined, lang), next && t('closed_until', undefined, lang)].filter(Boolean).join('\n');
    return {
      reply: { text },
      vars: { back_at: next ? formatMoment(next, plan.timeZone) : '' },
      cooldown: { key: `cooldown:hours:${chat.id}`, seconds: next ? Math.min(next - ts, MAX_DURATION) : 86400 },
    };
  },
};
