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
