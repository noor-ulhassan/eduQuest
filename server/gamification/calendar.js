// Calendar maths in the user's own timezone. A "day key" is a YYYY-MM-DD
// string: it sorts, compares and stores cleanly, and never shifts with the
// server's clock.

const formatters = new Map(); // Intl formatters are slow to build, so reuse them

function formatterFor(timezone) {
  if (!formatters.has(timezone)) {
    formatters.set(
      timezone,
      new Intl.DateTimeFormat("en-US", {
        timeZone: timezone,
        hourCycle: "h23",
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
      }),
    );
  }
  return formatters.get(timezone);
}

export function isValidTimezone(timezone) {
  if (typeof timezone !== "string" || !timezone || timezone.length > 64) return false;
  try {
    formatterFor(timezone);
    return true;
  } catch {
    return false;
  }
}

function localParts(date, timezone) {
  const zone = isValidTimezone(timezone) ? timezone : "UTC";
  const parts = {};
  for (const { type, value } of formatterFor(zone).formatToParts(date)) parts[type] = value;
  return parts;
}

export function dayKey(date = new Date(), timezone = "UTC") {
  const { year, month, day } = localParts(date, timezone);
  return `${year}-${month}-${day}`;
}

export const localHour = (date, timezone) => Number(localParts(date, timezone).hour);

const toUtc = (key) => Date.parse(`${key}T00:00:00Z`);
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const addDays = (key, days) =>
  new Date(toUtc(key) + days * MS_PER_DAY).toISOString().slice(0, 10);

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY);

/** The Monday of the week a day belongs to, used as that week's id. */
export function weekKey(key) {
  const weekday = new Date(toUtc(key)).getUTCDay(); // 0 = Sunday
  return addDays(key, weekday === 0 ? -6 : 1 - weekday);
}

/** The instant a local day begins, correct across daylight-saving changes. */
export function startOfDay(key, timezone = "UTC") {
  const target = toUtc(key);
  let instant = target;
  // Correct by the zone's offset; the second pass settles DST boundaries.
  for (let i = 0; i < 2; i++) {
    const p = localParts(new Date(instant), timezone);
    const shown = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
    instant += target - shown;
  }
  return new Date(instant);
}
