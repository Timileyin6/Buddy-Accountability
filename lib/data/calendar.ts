/** Calendar maths: which days a view shows, its title, and moving back and forward. */
import { addDays, addMonths, addYears, format, isSameDay, startOfWeek } from "date-fns";
import type { CalendarEvent } from "@/components/ui";
import { decimalHours, rangeLabelFull, rangeLabelLower } from "./format";
import type { TaskView } from "./types";

export type CalendarView = "year" | "month" | "week" | "day";
export const VIEWS: CalendarView[] = ["year", "month", "week", "day"];

export function isView(v: unknown): v is CalendarView {
  return typeof v === "string" && (VIEWS as string[]).includes(v);
}

export function weekStartOf(d: Date, weekStart: "mon" | "sun"): Date {
  return startOfWeek(d, { weekStartsOn: weekStart === "mon" ? 1 : 0 });
}

export function weekDates(d: Date, weekStart: "mon" | "sun"): Date[] {
  const first = weekStartOf(d, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

/**
 * Titles as the designs write them: "2026", "December 2026", "Dec 14 – 20" (or
 * "Dec 28 – Jan 3"), "Mon, Dec 14". Desktop: "Dec 14 – 20, 2026" and "Monday, Dec 14".
 */
export function viewTitle(view: CalendarView, d: Date, weekStart: "mon" | "sun", desktop = false): string {
  if (view === "year") return format(d, "yyyy");
  if (view === "month") return format(d, "MMMM yyyy");
  if (view === "day") return desktop ? format(d, "EEEE, MMM d") : format(d, "EEE, MMM d");
  const [first, last] = [weekStartOf(d, weekStart), addDays(weekStartOf(d, weekStart), 6)];
  const sameMonth = first.getMonth() === last.getMonth();
  if (desktop) {
    return sameMonth
      ? `${format(first, "MMM d")} – ${format(last, "d, yyyy")}`
      : `${format(first, "MMM d")} – ${format(last, "MMM d, yyyy")}`;
  }
  return `${format(first, "MMM d")} – ${sameMonth ? format(last, "d") : format(last, "MMM d")}`;
}

/** Previous / next: a year, a month (to its 1st), a week or a day. */
export function step(view: CalendarView, d: Date, by: 1 | -1): Date {
  if (view === "year") return addYears(d, by);
  if (view === "month") {
    const m = addMonths(d, by);
    return new Date(m.getFullYear(), m.getMonth(), 1);
  }
  return addDays(d, view === "week" ? 7 * by : by);
}

/**
 * A task as a calendar block. Phone labels read "10:00 AM – 11:00 AM", desktop "10:00 am – 11:00 am";
 * `withCategory` adds " · Work" (desktop Day view).
 */
export function toEvent(t: TaskView, style: "phone" | "desktop" = "phone", withCategory = false): CalendarEvent {
  return {
    id: t.id,
    title: t.title,
    color: t.category.color,
    start: decimalHours(t.start),
    end: decimalHours(t.end),
    timeLabel:
      (style === "phone" ? rangeLabelFull(t.start, t.end) : rangeLabelLower(t.start, t.end)) +
      (withCategory ? ` · ${t.category.name}` : ""),
    href: `/tasks/${t.id}`,
  };
}

/**
 * The blocks for one day of a Week or Day grid. Tasks outside the hours the grid shows
 * (firstHour to the end of lastHour) are left out, as the grids cannot draw them.
 */
export function dayEvents(
  tasks: TaskView[],
  day: Date,
  opts: { firstHour: number; lastHour: number; style?: "phone" | "desktop"; withCategory?: boolean },
): CalendarEvent[] {
  return tasks
    .filter((t) => isSameDay(t.start, day))
    .sort((a, b) => a.start.getTime() - b.start.getTime())
    .map((t) => toEvent(t, opts.style, opts.withCategory))
    .filter((e) => e.end > opts.firstHour && e.start < opts.lastHour + 1);
}

/** Category colours of each day's tasks in a month, for the month dots. */
export function monthDots(tasks: TaskView[], year: number, month: number): Record<number, string[]> {
  const out: Record<number, string[]> = {};
  for (const t of [...tasks].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    if (t.start.getFullYear() !== year || t.start.getMonth() !== month) continue;
    (out[t.start.getDate()] ??= []).push(t.category.color);
  }
  return out;
}

/** Tasks per day of a month (desktop month cells). */
export function monthTasks(tasks: TaskView[], year: number, month: number): Record<number, { title: string; color: string }[]> {
  const out: Record<number, { title: string; color: string }[]> = {};
  for (const t of [...tasks].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    if (t.start.getFullYear() !== year || t.start.getMonth() !== month) continue;
    (out[t.start.getDate()] ??= []).push({ title: t.title, color: t.category.color });
  }
  return out;
}

export function todayIn(view: { year: number; month?: number }, now: Date): boolean {
  return view.year === now.getFullYear() && (view.month === undefined || view.month === now.getMonth());
}

export { isSameDay };
