/**
 * The numbers on Profile. Pure functions, so they can be tested (rules: DECISIONS → Profile).
 * A task belongs to the day it starts on. Hours are the planned length of finished tasks, the
 * same rule as the weekly summary notification.
 */
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfYear,
  subMonths,
  subWeeks,
  subYears,
} from "date-fns";
import { weekStartOf } from "./calendar";
import { hoursLabel } from "./format";
import type { Category, Stats, StatsRange, TaskView, Trend } from "./types";

type StatTask = Pick<TaskView, "start" | "end" | "done"> & { category: Category };
type WeekStart = "mon" | "sun";

export type Period = {
  start: Date;
  end: Date;
  /** The period before */
  previousStart: Date;
  /** The same point in the period before, so a Tuesday isn't compared with a whole week */
  previousNow: Date;
};

export function statsPeriod(range: StatsRange, now: Date, weekStart: WeekStart): Period {
  if (range === "week") {
    const start = weekStartOf(now, weekStart);
    return { start, end: addWeeks(start, 1), previousStart: subWeeks(start, 1), previousNow: subWeeks(now, 1) };
  }
  if (range === "month") {
    const start = startOfMonth(now);
    return { start, end: addMonths(start, 1), previousStart: subMonths(start, 1), previousNow: subMonths(now, 1) };
  }
  const start = startOfYear(now);
  return { start, end: addYears(start, 1), previousStart: subYears(start, 1), previousNow: subYears(now, 1) };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const hoursOf = (tasks: StatTask[]) =>
  round1(tasks.reduce((sum, t) => sum + t.end.getTime() - t.start.getTime(), 0) / 3_600_000);

/** Tasks starting in [from, to). */
const startingIn = <T extends StatTask>(tasks: T[], from: Date, to: Date) => tasks.filter((t) => t.start >= from && t.start < to);

function totals(tasks: StatTask[], now: Date) {
  const done = tasks.filter((t) => t.done);
  // Tasks still to come don't count against you.
  const due = tasks.filter((t) => t.done || t.end <= now).length;
  return { tasksDone: done.length, hours: hoursOf(done), completion: due ? Math.round((done.length / due) * 100) : null };
}

/** "+6 on last week", "−4% on last week", "Same as last week"; null when there is nothing to compare with. */
function trend(now: number | null, before: number | null, range: StatsRange, label: (n: number) => string): Trend | null {
  if (now === null || before === null) return null;
  const diff = round1(now - before);
  if (diff === 0) return { text: `Same as last ${range}`, tone: "neutral" };
  return { text: `${diff > 0 ? "+" : "−"}${label(Math.abs(diff))} on last ${range}`, tone: diff > 0 ? "up" : "down" };
}

type Slot = { from: Date; to: Date; label: string; name: string };

/** The chart's columns: the days of the week, the weeks of the month (cut to the month) or the 12 months. */
function slots(range: StatsRange, p: Period, weekStart: WeekStart): Slot[] {
  const out: Slot[] = [];
  for (let from = p.start; from < p.end; ) {
    let to: Date;
    if (range === "week") {
      to = addDays(from, 1);
      out.push({ from, to, label: format(from, "EEE"), name: format(from, "EEEE") });
    } else if (range === "month") {
      const next = addWeeks(weekStartOf(from, weekStart), 1);
      to = next < p.end ? next : p.end;
      const last = addDays(to, -1);
      const days = isSameDay(from, last) ? format(from, "d") : `${format(from, "d")}–${format(last, "d")}`;
      out.push({ from, to, label: days, name: `${format(from, "MMMM")} ${days}` });
    } else {
      to = addMonths(from, 1);
      out.push({ from, to, label: format(from, "MMM"), name: format(from, "MMMM") });
    }
    from = to;
  }
  return out;
}

export function buildStats(tasks: StatTask[], range: StatsRange, now: Date, weekStart: WeekStart): Stats {
  const p = statsPeriod(range, now, weekStart);
  const current = startingIn(tasks, p.start, p.end);
  const before = startingIn(tasks, p.previousStart, p.previousNow);
  const t = totals(current, now);
  const b = before.length ? totals(before, p.previousNow) : null;

  const byCategory = new Map<string, { category: Category; tasks: StatTask[] }>();
  for (const task of current) {
    if (!task.done) continue;
    const entry = byCategory.get(task.category.id) ?? { category: task.category, tasks: [] };
    entry.tasks.push(task);
    byCategory.set(task.category.id, entry);
  }
  const minutes = (list: StatTask[]) => list.reduce((n, x) => n + x.end.getTime() - x.start.getTime(), 0);
  const all = [...byCategory.values()].map((c) => ({ ...c, length: minutes(c.tasks) })).sort((x, y) => y.length - x.length);
  const total = all.reduce((n, c) => n + c.length, 0);

  return {
    tasksDone: t.tasksDone,
    tasksDoneTrend: trend(t.tasksDone, b && b.tasksDone, range, String),
    hours: t.hours,
    hoursTrend: trend(t.hours, b && b.hours, range, hoursLabel),
    completion: t.completion,
    completionTrend: trend(t.completion, b && b.completion, range, (n) => `${n}%`),
    byCategory: all.map((c) => ({
      category: c.category,
      hours: hoursOf(c.tasks),
      percent: Math.round((c.length / total) * 100),
      ofLargest: c.length / all[0].length,
    })),
    chart: slots(range, p, weekStart).map((s) => {
      const inSlot = startingIn(current, s.from, s.to);
      return {
        label: s.label,
        name: s.name,
        planned: hoursOf(inSlot),
        done: hoursOf(inSlot.filter((x) => x.done)),
        current: s.from <= startOfDay(now) && startOfDay(now) < s.to,
      };
    }),
  };
}
