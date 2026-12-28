export const now = () => Math.floor(Date.now() / 1000);

export const FOREVER = 253402300799; // end of the year 9999
export const MAX_DURATION = 30 * 86400; // also the longest lifetime of a kv value

function parts(ts, timeZone) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  return Object.fromEntries(format.formatToParts(new Date(ts * 1000)).map((p) => [p.type, p.value]));
}

export function formatDate(ts, timeZone) {
  const { day, month, year } = parts(ts, timeZone);
  return `${day}/${month}/${year}`;
}

export function formatTime(ts, timeZone) {
  const { hour, minute } = parts(ts, timeZone);
  return `${hour}:${minute}`;
}

/** "Mon 4 Jan" */
export const formatDay = (ts, timeZone, lang = 'en') =>
  new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, { timeZone, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(ts * 1000));

/** The time alone when `ts` is today, otherwise date and time. */
export function formatMoment(ts, timeZone) {
  const time = formatTime(ts, timeZone);
  const date = formatDate(ts, timeZone);
  return date === formatDate(now(), timeZone) ? time : `${date} ${time}`;
}

export function isTimeZone(value) {
  if (typeof value !== 'string' || !value) return false;
  try {
    return Boolean(new Intl.DateTimeFormat('en', { timeZone: value }));
  } catch {
    return false;
  }
}

/** "09:30" -> 570 minutes, or null. */
export function parseClock(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** The wall clock of a timezone as { year, month, day, weekday (0 = Sunday), minute }. */
export function localTime(ts, timeZone) {
  const p = Object.fromEntries(Object.entries(parts(ts, timeZone)).map(([k, v]) => [k, Number(v)]));
  return {
    year: p.year, month: p.month, day: p.day, minute: p.hour * 60 + p.minute,
    weekday: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(),
  };
}

/** Unix time of a local date and minute of the day. `day` may run past the end of the month. */
export function fromLocal({ year, month, day }, minute, timeZone) {
  const wall = Date.UTC(year, month - 1, day, 0, minute) / 1000;
  const offset = (ts) => {
    const at = localTime(ts, timeZone);
    return Date.UTC(at.year, at.month - 1, at.day, 0, at.minute) / 1000 - ts;
  };
  return wall - offset(wall - offset(wall));
}

/** The next moment, after `ts`, when the local clock shows `minute`. */
export function nextClock(minute, ts, timeZone) {
  const today = localTime(ts, timeZone);
  const at = fromLocal(today, minute, timeZone);
  return at > ts ? at : fromLocal({ ...today, day: today.day + 1 }, minute, timeZone);
}

/** "2027-01-26" -> { year, month, day }, or null when there is no such day. */
export function parseDate(value) {
  const match = /^(\d{4})-(\d\d)-(\d\d)$/.exec(value ?? '');
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? { year, month, day } : null;
}

/** "2h text", "18:00 text", "2027-01-26 09:00 text" or "daily 09:00 text", or null. */
export function parseWhen(args, ts, timeZone) {
  const match = /^(daily\s+)?(?:(\d{4}-\d\d-\d\d)\s+)?(\S+)\s+(\S[\s\S]*)$/i.exec(args.trim());
  if (!match) return null;
  const [, daily, dateText, when, text] = match;
  const clock = parseClock(when);
  const date = parseDate(dateText);
  const seconds = parseDuration(when);
  let runAt = null;
  if (dateText) runAt = date && clock !== null && !daily ? fromLocal(date, clock, timeZone) : null;
  else if (clock !== null) runAt = nextClock(clock, ts, timeZone);
  else if (seconds && !daily) runAt = ts + seconds;
  return runAt > ts ? { runAt, daily: Boolean(daily), text } : null;
}

export function inHours(ts, timeZone, { from, to }) {
  const minute = parseClock(formatTime(ts, timeZone));
  const [start, end] = [parseClock(from), parseClock(to)];
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
}

/** Splits "lunch 30m", "2h meeting" or "driving until 18:00" into a reason and an end time. */
export function parseUntil(args, ts, timeZone) {
  const words = args.split(/\s+/).filter(Boolean);
  const endOf = (word) => {
    const seconds = parseDuration(word);
    if (seconds) return ts + seconds;
    const clock = parseClock(word);
    return clock === null ? null : nextClock(clock, ts, timeZone);
  };
  let until = endOf(words.at(-1));
  if (until) {
    words.pop();
    if (/^(for|in|until|till)$/i.test(words.at(-1) ?? '')) words.pop();
  } else {
    until = endOf(words[0]);
    if (until) words.shift();
  }
  return { reason: words.join(' '), until };
}

/** "2h", "30m", "1h30m", "2d" -> seconds, or null when invalid or over 30 days. */
export function parseDuration(value) {
  const match = /^(?:(\d{1,3})d)?(?:(\d{1,3})h)?(?:(\d{1,4})m)?$/.exec(value ?? '');
  if (!match) return null;
  const [days, hours, minutes] = match.slice(1).map((n) => Number(n ?? 0));
  const seconds = days * 86400 + hours * 3600 + minutes * 60;
  return seconds > 0 && seconds <= MAX_DURATION ? seconds : null;
}
