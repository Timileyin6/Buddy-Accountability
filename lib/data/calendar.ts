/** Calendar maths: which days a view shows, its title, and moving back and forward. */
import { addDays, addMonths, addYears, format, isSameDay, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import type { CalendarEvent } from "@/components/ui";
import { gridHours, layoutLanes } from "@/lib/utils/calendar-layout";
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
 * `withCategory` adds " · Work" (desktop Day view). A task that runs past midnight is drawn
 * on its first day, up to midnight (end 24).
 */
export function toEvent(t: TaskView, style: "phone" | "desktop" = "phone", withCategory = false): CalendarEvent {
  return {
    id: t.id,
    title: t.title,
    color: t.category.color,
    start: decimalHours(t.start),
    end: isSameDay(t.start, t.end) ? decimalHours(t.end) : 24,
    timeLabel:
      (style === "phone" ? rangeLabelFull(t.start, t.end) : rangeLabelLower(t.start, t.end)) +
      (withCategory ? ` · ${t.category.name}` : ""),
    href: `/tasks/${t.id}`,
  };
}

/** The blocks for one day of a Week or Day grid, overlapping ones side by side. */
export function dayEvents(
  tasks: TaskView[],
  day: Date,
  opts: { style?: "phone" | "desktop"; withCategory?: boolean } = {},
): CalendarEvent[] {
  return layoutLanes(
    tasks
      .filter((t) => isSameDay(t.start, day))
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((t) => toEvent(t, opts.style, opts.withCategory)),
  );
}

/** "8 AM" → 8, "5:30 PM" → 17, "12 AM" → 0. Null if it isn't a time. */
export function hourOfLabel(label: string): number | null {
  const m = label.trim().match(/^(\d{1,2})(?::\d{2})?\s*(am|pm)$/i);
  if (!m || +m[1] < 1 || +m[1] > 12) return null;
  return (+m[1] % 12) + (m[2].toLowerCase() === "pm" ? 12 : 0);
}

/**
 * The hours a Week or Day grid shows: the working hours from Settings (8 AM – 8 PM by default,
 * as the designs show), widened to fit the blocks. `extra` adds hours at the end (the desktop
 * Day design runs one hour longer, to 9 PM).
 */
export function hoursFor(
  events: CalendarEvent[],
  work: { workStart: string; workEnd: string },
  extra = 0,
): { firstHour: number; lastHour: number } {
  let firstHour = hourOfLabel(work.workStart) ?? 8;
  let lastHour = hourOfLabel(work.workEnd) ?? 20;
  if (/:(?!00)\d\d/.test(work.workEnd)) lastHour += 1; // 5:30 PM: show the whole hour
  if (lastHour <= firstHour) [firstHour, lastHour] = [8, 20];
  return gridHours(events, { firstHour, lastHour: Math.min(23, lastHour + extra) });
}

/**
 * The days a view shows tasks for, from midnight to midnight: [from, to).
 * Year shows no tasks, so it needs none.
 */
export function visibleRange(view: CalendarView, d: Date, weekStart: "mon" | "sun"): { from: Date; to: Date } | null {
  if (view === "year") return null;
  if (view === "day") return { from: startOfDay(d), to: addDays(startOfDay(d), 1) };
  if (view === "week") {
    const from = weekStartOf(d, weekStart);
    return { from, to: addDays(from, 7) };
  }
  const from = startOfMonth(d);
  return { from, to: addMonths(from, 1) };
}

/** Tasks are loaded a month at a time: "2026-12" for each month that [from, to) touches. */
export function monthKeys(from: Date, to: Date): string[] {
  const out: string[] = [];
  for (let m = startOfMonth(from); m < to; m = addMonths(m, 1)) out.push(format(m, "yyyy-MM"));
  return out;
}

/** Months ("2026-12") joined into the fewest [from, to) ranges, in order, to load in one go each. */
export function monthRuns(keys: Iterable<string>): { from: Date; to: Date }[] {
  const months = [...new Set(keys)].sort().map((k) => {
    const [y, m] = k.split("-").map(Number);
    return new Date(y, m - 1, 1);
  });
  const runs: { from: Date; to: Date }[] = [];
  for (const m of months) {
    const last = runs.at(-1);
    if (last && last.to.getTime() === m.getTime()) last.to = addMonths(m, 1);
    else runs.push({ from: m, to: addMonths(m, 1) });
  }
  return runs;
}

/**
 * The first-run calendar (EmptyCalendar) shows on the phone's Month view when the user has
 * no tasks at all, once their data has loaded. `preview` (?empty=1) shows it anyway.
 */
export function showsEmptyCalendar(o: { view: CalendarView; preview: boolean; ready: boolean; taskCount: number }): boolean {
  return o.view === "month" && (o.preview || (o.ready && o.taskCount === 0));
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
