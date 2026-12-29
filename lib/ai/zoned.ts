/**
 * Times in the user's timezone, for server code (the server itself runs in UTC).
 * A "local time" here is text like "2026-12-30T09:00", which is also how the AI model writes times.
 */

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    formatters.set(tz, f);
  }
  return f;
}

/** "2026-12-30T09:00" on the clock in `tz`. */
export function toLocal(d: Date, tz: string): string {
  const p = Object.fromEntries(formatter(tz).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** The moment a local time means in `tz`; null if it isn't a real date, or the clocks skip that time. */
export function fromLocal(text: string, tz: string): Date | null {
  const m = text.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::00)?$/);
  if (!m) return null;
  const local = `${m[1]}T${m[2]}`;
  const wanted = Date.parse(`${local}Z`);
  if (Number.isNaN(wanted)) return null;
  let t = wanted;
  // Correct by the timezone's offset; a second time in case the clocks change in between.
  for (let i = 0; i < 2; i++) t += wanted - Date.parse(`${toLocal(new Date(t), tz)}Z`);
  const d = new Date(t);
  return toLocal(d, tz) === local ? d : null;
}

/** The date `days` after a yyyy-MM-dd date. */
export function addDaysTo(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** True for a real yyyy-MM-dd date (not 2026-02-30). */
export function isDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const t = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === date;
}

/** Midnight at the start of a local date. Where the clocks skip midnight, the first hour that exists. */
export function startOfDate(date: string, tz: string): Date {
  return fromLocal(`${date}T00:00`, tz) ?? fromLocal(`${date}T01:00`, tz) ?? new Date(`${date}T00:00:00Z`);
}

/** "Wed" for a yyyy-MM-dd date. */
export function weekday(date: string): string {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(`${date}T00:00:00Z`).getUTCDay()];
}
