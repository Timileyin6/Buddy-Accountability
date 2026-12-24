/**
 * Pure layout maths for the calendar grids (no dates from the database here).
 * Times are given as decimal hours in the user's timezone: 12.5 = 12:30.
 */

export type WeekStart = "mon" | "sun";

/** Where a task block sits in a Week or Day grid, in pixels. */
export function blockPosition(
  start: number,
  end: number,
  opts: { firstHour: number; hourHeight: number; inset: number },
): { top: number; height: number } {
  const { firstHour, hourHeight, inset } = opts;
  // Each block is pulled in by `inset` px at the top and bottom so neighbours don't touch.
  return {
    top: (start - firstHour) * hourHeight + inset,
    height: Math.max(0, (end - start) * hourHeight - inset * 2),
  };
}

/** Pixel offset of the current-time line, or null when now is outside the visible hours. */
export function nowLineTop(
  now: number,
  opts: { firstHour: number; lastHour: number; hourHeight: number },
): number | null {
  if (now < opts.firstHour || now > opts.lastHour + 1) return null;
  return (now - opts.firstHour) * opts.hourHeight;
}

/**
 * The cells of a month laid out under the weekday header: leading blanks (null)
 * then 1…daysInMonth. `month` is 0-based like JavaScript dates.
 */
export function monthCells(year: number, month: number, weekStart: WeekStart): Array<number | null> {
  const firstDow = new Date(year, month, 1).getDay(); // 0 = Sunday
  const offset = weekStart === "mon" ? (firstDow + 6) % 7 : firstDow;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<number | null> = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= days; d++) cells.push(d);
  return cells;
}

/** Weekday header letters or short names, starting on the user's week start. */
export function weekdayLabels(weekStart: WeekStart, style: "letter" | "short"): string[] {
  const mon = style === "letter" ? ["M", "T", "W", "T", "F", "S", "S"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return weekStart === "mon" ? mon : [mon[6], ...mon.slice(0, 6)];
}

/** Month dots: the first `max` distinct colours, in order. */
export function distinctColors(colors: string[], max = 3): string[] {
  const out: string[] = [];
  for (const c of colors) {
    if (!out.some((o) => o.toLowerCase() === c.toLowerCase())) out.push(c);
    if (out.length === max) break;
  }
  return out;
}

/** Hour labels for a grid: "8am" (phone) or "8 am" (desktop). */
export function hourLabels(firstHour: number, lastHour: number, spaced: boolean): string[] {
  const out: string[] = [];
  for (let h = firstHour; h <= lastHour; h++) {
    const h12 = ((h + 11) % 12) + 1;
    out.push(`${h12}${spaced ? " " : ""}${h < 12 || h === 24 ? "am" : "pm"}`);
  }
  return out;
}

/**
 * The hours a Week or Day grid shows: `base` (the working hours) widened to fit every
 * block, so a 7 AM or 10 PM task is never cut off. `lastHour` is the last hour label;
 * the grid runs to the end of that hour. Blocks end at 24 at most (midnight).
 */
export function gridHours(
  events: { start: number; end: number }[],
  base: { firstHour: number; lastHour: number },
): { firstHour: number; lastHour: number } {
  let first = base.firstHour;
  let last = base.lastHour;
  for (const e of events) {
    first = Math.min(first, Math.floor(e.start));
    last = Math.max(last, Math.ceil(e.end) - 1);
  }
  first = Math.max(0, Math.min(23, first));
  last = Math.max(first, Math.min(23, last));
  return { firstHour: first, lastHour: last };
}

/**
 * Overlapping blocks share their column side by side. Each block gets a `lane` (0 = left)
 * and `lanes`, how many lanes its group of overlapping blocks needs. Blocks that only touch
 * (one ends as the next starts) don't overlap.
 */
export function layoutLanes<T extends { start: number; end: number }>(events: T[]): (T & { lane: number; lanes: number })[] {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: (T & { lane: number; lanes: number })[] = [];
  let group: (T & { lane: number; lanes: number })[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const flush = () => {
    for (const e of group) e.lanes = laneEnds.length;
    out.push(...group);
    group = [];
    laneEnds = [];
    groupEnd = -Infinity;
  };
  for (const e of sorted) {
    if (e.start >= groupEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= e.start);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(e.end);
    } else {
      laneEnds[lane] = e.end;
    }
    group.push({ ...e, lane, lanes: 1 });
    groupEnd = Math.max(groupEnd, e.end);
  }
  flush();
  return out;
}
