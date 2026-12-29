/** Date and time wording used across the screens, in the exact styles the designs use. */
import {
  addMonths,
  addYears,
  differenceInMinutes,
  format,
  isSameDay,
} from "date-fns";

/** "2:00 PM" */
export function timeLabel(d: Date): string {
  return format(d, "h:mm a");
}

/** "12:30 – 1:30 PM", or "11:30 AM – 12:30 PM" when the halves differ. */
export function rangeLabel(start: Date, end: Date): string {
  const same = format(start, "a") === format(end, "a");
  return `${format(start, same ? "h:mm" : "h:mm a")} – ${format(end, "h:mm a")}`;
}

/** Calendar blocks: "12:30 pm – 1:30 pm" (desktop) */
export function rangeLabelLower(start: Date, end: Date): string {
  return `${format(start, "h:mm")} ${format(start, "a").toLowerCase()} – ${format(end, "h:mm")} ${format(end, "a").toLowerCase()}`;
}

/** Calendar day lists: "12:30 PM – 1:30 PM" */
export function rangeLabelFull(start: Date, end: Date): string {
  return `${format(start, "h:mm a")} – ${format(end, "h:mm a")}`;
}

/** Up next on the phone: "1 hr", "1 hr 30 min", "30 min". Desktop drops "min" after hours ("1 hr 30"). */
export function durationLabel(
  minutes: number,
  style: "phone" | "desktop" = "phone",
): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return style === "phone" ? `${h} hr ${m} min` : `${h} hr ${m}`;
}

export function minutesBetween(start: Date, end: Date): number {
  return differenceInMinutes(end, start);
}

/** "Monday, 14 December" */
export function longDate(d: Date): string {
  return format(d, "EEEE, d MMMM");
}

/** "Mon, 14 Dec" (Add task date field) */
export function shortDate(d: Date): string {
  return format(d, "EEE, d MMM");
}

/** Task details: "Today · 12:30 – 1:30 PM" or "Tue 15 Dec · 9:00 – 10:30 AM" */
export function whenLabel(start: Date, end: Date, now: Date): string {
  const day = isSameDay(start, now) ? "Today" : format(start, "EEE d MMM");
  return `${day} · ${rangeLabel(start, end)}`;
}

/** Decimal hours in the day: 12:30 → 12.5 (for the calendar grids). */
export function decimalHours(d: Date): number {
  return d.getHours() + d.getMinutes() / 60;
}

/** "18:24" from seconds. */
export function clockLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** "21.5h", "8h" */
export function hoursLabel(h: number): string {
  return `${Number.isInteger(h) ? h : h.toFixed(1)}h`;
}

/** yyyy-MM-dd, for addresses like /calendar?date=2026-12-14 */
export function isoDay(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

/** Parses yyyy-MM-dd as a local date; null if it is not one. */
export function parseIsoDay(s: string | undefined | null): Date | null {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 ? date : null;
}

/**
 * Reads the Add task "Time" field: "3:00 – 4:00 PM", "9 – 10:30 AM", "11:30 AM – 12:30 PM".
 * Returns start and end on `day`, or null if it can't be read or ends before it starts.
 */
export function parseTimeRange(
  text: string,
  day: Date,
): { start: Date; end: Date } | null {
  const r = readTimes(text, day);
  return r && r.start < r.end ? r : null;
}

/** True when the Time field reads as two times but the end is not after the start ("4 – 3 PM"). */
export function endsBeforeStart(text: string): boolean {
  const r = readTimes(text, new Date(2000, 0, 1));
  return !!r && r.start >= r.end;
}

function readTimes(text: string, day: Date): { start: Date; end: Date } | null {
  const m = text
    .trim()
    .match(
      /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*[–—-]\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i,
    );
  if (!m) return null;
  const [, sh, sm = "0", sMer, eh, em = "0", eMer] = m;
  const to24 = (h: number, mer: string) =>
    (h % 12) + (mer.toLowerCase() === "pm" ? 12 : 0);
  const make = (h: number, mi: number) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, mi);
  if (+sh > 12 || +eh > 12 || +sm > 59 || +em > 59) return null;
  const end = make(to24(+eh, eMer), +em);
  let start = make(to24(+sh, sMer ?? eMer), +sm);
  // "11:30 – 12:30 PM" means 11:30 AM.
  if (!sMer && start >= end && +eh === 12)
    start = make(to24(+sh, eMer.toLowerCase() === "pm" ? "am" : "pm"), +sm);
  return { start, end };
}

/** The time wheel's start and end, in minutes after midnight. */
export type MinuteRange = { start: number; end: number };

/** "3:00 – 4:00 PM" → { start: 900, end: 960 }, or null if the Time field can't be read. */
export function minuteRange(text: string): MinuteRange | null {
  const r = parseTimeRange(text, new Date(2000, 0, 1));
  const m = (d: Date) => d.getHours() * 60 + d.getMinutes();
  return r && { start: m(r.start), end: m(r.end) };
}

/** 900 → "3:00 PM" (time wheel tabs). */
export function minuteLabel(m: number): string {
  return timeLabel(new Date(2000, 0, 1, Math.floor(m / 60), m % 60));
}

/** { start: 900, end: 960 } → "3:00 – 4:00 PM", the Time field's text. */
export function minuteRangeLabel({ start, end }: MinuteRange): string {
  const d = (m: number) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
  return rangeLabel(d(start), d(end));
}

/**
 * Reads a date field ("Mon, 14 Dec", "14 Dec" or "Tue, 14 Dec 2027") in the year it names,
 * else in the year of `ref`.
 */
export function parseShortDate(text: string, ref: Date): Date | null {
  const m = text
    .trim()
    .match(
      /^(?:[a-z]{3},?\s*)?(\d{1,2})\s+([a-z]{3})[a-z]*(?:,?\s+(\d{4}))?$/i,
    );
  if (!m) return null;
  const months = [
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ];
  const month = months.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  const d = new Date(m[3] ? +m[3] : ref.getFullYear(), month, +m[1]);
  return d.getMonth() === month ? d : null;
}

/**
 * Reads the Add task "Date" field. Without a year, "4 Jan" typed in December means next January:
 * a date more than six months before `ref` is taken to be next year. With `after` (a repeat's
 * end date), any date before `ref` is taken to be next year.
 */
export function parseDateField(
  text: string,
  ref: Date,
  after = false,
): Date | null {
  const d = parseShortDate(text, ref);
  if (!d || /\d{4}\s*$/.test(text)) return d;
  const limit = after
    ? new Date(ref.getFullYear(), ref.getMonth(), ref.getDate())
    : addMonths(ref, -6);
  return d < limit ? addYears(d, 1) : d;
}

/** The Add task "Date" field's text: "Mon, 14 Dec", with the year only when it isn't the obvious one. */
export function dateFieldLabel(d: Date, ref: Date, after = false): string {
  const short = shortDate(d);
  const read = parseDateField(short, ref, after);
  return read && isSameDay(read, d) ? short : `${short} ${d.getFullYear()}`;
}
