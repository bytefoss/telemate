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

export function inHours(ts, timeZone, { from, to }) {
  const minute = parseClock(formatTime(ts, timeZone));
  const [start, end] = [parseClock(from), parseClock(to)];
  return start <= end ? minute >= start && minute < end : minute >= start || minute < end;
}

/**
 * Splits "lunch 30m", "2h meeting" or "driving until 18:00" into a reason and an end time.
 * shortcut: a clock time is off by the shift when daylight saving changes before it; fix when that matters.
 */
export function parseUntil(args, ts, timeZone) {
  const words = args.split(/\s+/).filter(Boolean);
  const endOf = (word) => {
    const seconds = parseDuration(word);
    if (seconds) return ts + seconds;
    const clock = parseClock(word);
    if (clock === null) return null;
    const minutes = (clock - parseClock(formatTime(ts, timeZone)) + 1440) % 1440 || 1440;
    return ts - (ts % 60) + minutes * 60;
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
