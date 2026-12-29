/** Free time inside the user's working hours. Pure code: no AI is used for this. */
import { addDaysTo, fromLocal, toLocal, weekday } from "./zoned";

export type Span = { start: Date; end: Date };
export type Hours = { tz: string; /** "08:00" */ workStart: string; workEnd: string; buffer: boolean };

const MIN = 60_000;
export const BUFFER_MINUTES = 10;
/** The 10 free minutes go after tasks longer than this. */
const LONG = 60 * MIN;

/** When the time after a task is free again (10 minutes later after a long task, with the buffer on). */
export function freeAfter(t: Span, buffer: boolean): number {
  return t.end.getTime() + (buffer && t.end.getTime() - t.start.getTime() > LONG ? BUFFER_MINUTES * MIN : 0);
}

/** The free spans of at least `minutes` on each date from `from` to `to` (both included), after `now`. */
export function freeTime(busy: Span[], from: string, to: string, minutes: number, hours: Hours, now: Date): Span[] {
  const sorted = [...busy].sort((a, b) => a.start.getTime() - b.start.getTime());
  const out: Span[] = [];
  for (let date = from; date <= to; date = addDaysTo(date, 1)) {
    const open = fromLocal(`${date}T${hours.workStart}`, hours.tz);
    const close = fromLocal(`${date}T${hours.workEnd}`, hours.tz);
    if (!open || !close) continue;
    // Start on a quarter of an hour, so today's first slot isn't "12:57".
    let at = Math.max(open.getTime(), Math.ceil(now.getTime() / (15 * MIN)) * 15 * MIN);
    const add = (end: number) => {
      if (end - at >= minutes * MIN) out.push({ start: new Date(at), end: new Date(end) });
    };
    for (const t of sorted) {
      const again = freeAfter(t, hours.buffer);
      if (again <= at || t.start.getTime() >= close.getTime()) continue;
      add(t.start.getTime());
      at = Math.max(at, again);
    }
    add(close.getTime());
  }
  return out;
}

/** "9:00 AM" from a local time's "09:00". */
function clock(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** The answer to the "Find free time" chip. `free` covers 7 days from today. */
export function freeTimeReply(free: Span[], hours: Hours): string {
  if (free.length === 0) return "You have no free time in the next 7 days during your working hours.";
  const total = free.reduce((n, s) => n + s.end.getTime() - s.start.getTime(), 0) / (60 * MIN);
  const longest = [...free]
    .sort((a, b) => b.end.getTime() - b.start.getTime() - (a.end.getTime() - a.start.getTime()) || a.start.getTime() - b.start.getTime())
    .slice(0, 5)
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  const lines = longest.map((s) => {
    const [date, from] = toLocal(s.start, hours.tz).split("T");
    return `${weekday(date)} ${clock(from)} – ${clock(toLocal(s.end, hours.tz).split("T")[1])}`;
  });
  const h = Math.round(total * 2) / 2;
  return `You have ${h} free ${h === 1 ? "hour" : "hours"} in the next 7 days. Your longest free times:\n${lines.join("\n")}`;
}
