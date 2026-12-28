import { t } from '../locales/index.js';
import { setState } from './state.js';
import { formatMoment, now, parseDuration, parseUntil } from './time.js';

/** Reads "lunch 30m". The name of a quick status alone, such as "sleeping", brings its own duration. */
export function readAway(args, settings) {
  const { reason, until } = parseUntil(args.slice(0, 200), now(), settings.get('timezone'));
  const statuses = settings.get('away.statuses');
  const quick = reason.toLowerCase();
  if (until || !Object.hasOwn(statuses, quick)) return { reason, until };
  return { reason, until: now() + parseDuration(statuses[quick]) };
}

/** Turns away messages on and returns the confirmation for the owner. */
export async function startAway(ownerId, settings, args) {
  const { reason, until } = readAway(args, settings);
  await setState('away', ownerId, { since: now(), until, reason });
  return t(until ? 'away_on_until' : 'away_on', { reason, until: until && formatMoment(until, settings.get('timezone')) });
}
