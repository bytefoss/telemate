import { fromLocal, localTime, parseClock, parseDate } from './time.js';

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY = 1440;

/**
 * "mon-fri 09:00-18:00; sat 10:00-13:00, 14:00-16:00" -> { 1: [[540, 1080]], … }, or null.
 * A range that ends at or before its start runs into the next day.
 */
export function parseWeek(value) {
  if (typeof value !== 'string') return null;
  const week = {};
  for (const entry of value.toLowerCase().split(/[;\n]/).filter((part) => part.trim())) {
    const match = /^\s*([a-z,-]+)\s+(.+)$/.exec(entry);
    if (!match) return null;
    const ranges = match[2].split(',').map((range) => {
      const [from, to, extra] = range.trim().split(/\s*-\s*/).map(parseClock);
      if (from == null || to == null || extra !== undefined) return null;
      return [from, to <= from ? to + DAY : to];
    });
    if (ranges.includes(null)) return null;
    for (const span of match[1].split(',')) {
      const [first, last = first, extra] = span.split('-').map((day) => DAYS.indexOf(day));
      if (first < 0 || last < 0 || extra !== undefined) return null;
      for (let day = first; ; day = (day + 1) % 7) {
        week[day] = [...(week[day] ?? []), ...ranges].sort((a, b) => a[0] - b[0]);
        if (day === last) break;
      }
    }
  }
  return Object.keys(week).length ? week : null;
}

/** "2027-01-26 Republic Day; 2027-08-15" -> ['2027-01-26', '2027-08-15'], or null. */
export function parseHolidays(value) {
  if (typeof value !== 'string') return null;
  const dates = value.split(/[;\n]/).map((entry) => entry.trim().split(/\s+/)[0]).filter(Boolean);
  return dates.every(parseDate) ? dates : null;
}

/** The opening ranges of the local day `offset` days from `ts`. Holidays have none. */
export function rangesOf({ week, holidays, timeZone }, ts, offset) {
  const today = localTime(ts, timeZone);
  const date = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
  if (holidays.includes(date.toISOString().slice(0, 10))) return [];
  return week[date.getUTCDay()] ?? [];
}

export function isOpen(plan, ts) {
  const { minute } = localTime(ts, plan.timeZone);
  const inside = (at) => ([from, to]) => at >= from && at < to;
  return rangesOf(plan, ts, 0).some(inside(minute)) || rangesOf(plan, ts, -1).some(inside(minute + DAY));
}

/** When it opens after `ts`, or null when it stays closed for a month. */
export function nextOpening(plan, ts) {
  const today = localTime(ts, plan.timeZone);
  for (let offset = 0; offset <= 31; offset++) {
    for (const [from] of rangesOf(plan, ts, offset)) {
      const at = fromLocal({ ...today, day: today.day + offset }, from, plan.timeZone);
      if (at > ts) return at;
    }
  }
  return null;
}

/** Opening hours from the settings, or null when none are set. `own` names a setting that replaces the week. */
export function openingPlan(settings, own) {
  const week = parseWeek((own && settings.get(own)) ?? settings.get('hours.week'));
  return week && { week, holidays: parseHolidays(settings.get('hours.holidays')) ?? [], timeZone: settings.get('timezone') };
}
