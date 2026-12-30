/**
 * What to write to the database for each task action, as a list of steps ("writes").
 * Pure functions, so the rules can be tested without a database; lib/data/tasks.ts runs them.
 *
 * Repeating tasks (DESIGN_SPEC → Repeating tasks): a repeating task is ONE row holding the
 * pattern. Changing one day writes a task_exceptions row:
 * - Mark as done / not done → that day's status
 * - +15 min, or editing "This one" → that day's moved_start / moved_end
 * - deleting "This one" → status 'skipped'
 * "This and future" ends the old series the day before (repeat_until) and, for an edit, starts
 * a new series on that day. "All" changes the row itself.
 */
import { addDays, format } from "date-fns";
import type { TableInsert, TableUpdate } from "./db";
import { parseIsoDay } from "./format";
import type { EditScope, RepeatRule, TaskEdit, TaskView } from "./types";

type TaskInsert = TableInsert<"tasks">;
type TaskUpdate = TableUpdate<"tasks">;
type ExceptionInsert = TableInsert<"task_exceptions">;

export type Write =
  | { op: "insertTask"; row: TaskInsert & { id: string } }
  | { op: "updateTask"; id: string; values: TaskUpdate }
  | { op: "deleteTask"; id: string }
  /** Insert or update one day's exception; only the columns given change. */
  | { op: "upsertException"; row: ExceptionInsert }
  /** Remove a task's exceptions on and after `from` (yyyy-MM-dd). */
  | { op: "deleteExceptionsFrom"; taskId: string; from: string }
  /** Copy a task's steps to another task (a new series made by "This and future"). */
  | { op: "copySteps"; from: string; to: string };

/** The task fields planEdit and planAdd need. */
type PlanTask = Pick<
  TaskView,
  "taskId" | "occurrenceDate" | "start" | "end" | "done" | "repeat" | "seriesStart" | "seriesEnd" | "reminderMinutes" | "isPrivate"
>;

const iso = (d: Date) => d.toISOString();

/** yyyy-MM-dd of the day before. */
export function dayBefore(date: string): string {
  const d = parseIsoDay(date);
  if (!d) throw new Error(`Not a date: ${date}`);
  return format(addDays(d, -1), "yyyy-MM-dd");
}

/** The local date (yyyy-MM-dd) of a time. */
const localDay = (d: Date) => format(d, "yyyy-MM-dd");

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}

/** The repeat columns of a task row. Weekly needs at least one day: the start's weekday if none. */
export function ruleColumns(rule: RepeatRule, start: Date): Pick<TaskInsert, "repeat_freq" | "repeat_interval" | "repeat_days" | "repeat_until"> {
  const weekly = rule.freq === "weekly";
  const days = [...new Set(rule.days)].sort((a, b) => a - b);
  return {
    repeat_freq: rule.freq,
    repeat_interval: rule.freq === "none" ? 1 : Math.max(1, Math.round(rule.interval)),
    repeat_days: weekly ? (days.length ? days : [isoWeekday(start)]) : null,
    repeat_until: rule.freq === "none" ? null : rule.until,
  };
}

/** Same repeat pattern (the order of the days doesn't matter). */
export function sameRule(a: RepeatRule, b: RepeatRule): boolean {
  const days = (r: RepeatRule) => [...r.days].sort().join();
  return a.freq === b.freq && a.interval === b.interval && a.until === b.until && days(a) === days(b);
}

/** True when the only change is the date or time, which is all "This one" can change. */
export function onlyTimeChanged(task: Pick<TaskView, "title" | "categoryId" | "notes" | "isPrivate" | "rule">, edit: TaskEdit): boolean {
  return edit.title === task.title && edit.categoryId === task.categoryId && edit.notes === task.notes && edit.isPrivate === task.isPrivate && sameRule(task.rule, edit.rule);
}

/**
 * When this day would start if it had not been moved: its date at the series' time of day.
 * (In the device's timezone, which the profile's timezone follows: see rows.ts → timezoneToSave.)
 */
export function plannedStart(task: Pick<PlanTask, "occurrenceDate" | "seriesStart">): Date {
  const d = parseIsoDay(task.occurrenceDate);
  if (!d) throw new Error(`Not a date: ${task.occurrenceDate}`);
  d.setHours(task.seriesStart.getHours(), task.seriesStart.getMinutes(), task.seriesStart.getSeconds(), 0);
  return d;
}

const isFirstDay = (t: PlanTask) => t.occurrenceDate === localDay(t.seriesStart);

/** A new task (Add task, Quick start). */
export function planAdd(ctx: { userId: string; id: string; reminderMinutes: number | null }, edit: TaskEdit): Write[] {
  return [
    {
      op: "insertTask",
      row: {
        id: ctx.id,
        user_id: ctx.userId,
        title: edit.title,
        category_id: edit.categoryId || null,
        notes: edit.notes,
        is_private: edit.isPrivate,
        start_at: iso(edit.start),
        end_at: iso(edit.end),
        reminder_minutes: ctx.reminderMinutes,
        ...ruleColumns(edit.rule, edit.start),
      },
    },
  ];
}

/**
 * Save the Edit sheet. `scope` only matters for a repeating task.
 * "This one" changes only the time (the screen offers it only when onlyTimeChanged).
 * `ctx.newId` is the id for the new series that "This and future" may create.
 */
export function planEdit(task: PlanTask, edit: TaskEdit, scope: EditScope, ctx: { userId: string; newId: string }): Write[] {
  const common = { title: edit.title, category_id: edit.categoryId || null, notes: edit.notes, is_private: edit.isPrivate };

  if (task.repeat === "none") {
    return [
      {
        op: "updateTask",
        id: task.taskId,
        values: { ...common, start_at: iso(edit.start), end_at: iso(edit.end), ...ruleColumns(edit.rule, edit.start) },
      },
    ];
  }

  if (scope === "one") {
    return [
      {
        op: "upsertException",
        row: { task_id: task.taskId, occurrence_date: task.occurrenceDate, moved_start: iso(edit.start), moved_end: iso(edit.end) },
      },
    ];
  }

  if (scope === "future" && !isFirstDay(task)) {
    return [
      { op: "updateTask", id: task.taskId, values: { repeat_until: dayBefore(task.occurrenceDate) } },
      { op: "deleteExceptionsFrom", taskId: task.taskId, from: task.occurrenceDate },
      {
        op: "insertTask",
        row: {
          id: ctx.newId,
          user_id: ctx.userId,
          ...common,
          start_at: iso(edit.start),
          end_at: iso(edit.end),
          reminder_minutes: task.reminderMinutes,
          ...ruleColumns(edit.rule, edit.start),
        },
      },
      { op: "copySteps", from: task.taskId, to: ctx.newId },
    ];
  }

  // "All" (or "This and future" from the first day, which is the same thing).
  if (edit.rule.freq === "none") {
    // Stops repeating: keep just this day, at its new time.
    return [
      {
        op: "updateTask",
        id: task.taskId,
        values: {
          ...common,
          start_at: iso(edit.start),
          end_at: iso(edit.end),
          status: task.done ? "done" : "todo",
          ...ruleColumns(edit.rule, edit.start),
        },
      },
      { op: "deleteExceptionsFrom", taskId: task.taskId, from: "0001-01-01" },
    ];
  }
  // Move the whole series by the same amount this day was moved, with the new length.
  const shift = edit.start.getTime() - plannedStart(task).getTime();
  const start = new Date(task.seriesStart.getTime() + shift);
  const end = new Date(start.getTime() + (edit.end.getTime() - edit.start.getTime()));
  return [
    {
      op: "updateTask",
      id: task.taskId,
      values: { ...common, start_at: iso(start), end_at: iso(end), ...ruleColumns(edit.rule, start) },
    },
  ];
}

export function planDelete(task: PlanTask, scope: EditScope): Write[] {
  if (task.repeat === "none" || scope === "all") return [{ op: "deleteTask", id: task.taskId }];
  if (scope === "one") {
    return [
      {
        op: "upsertException",
        row: { task_id: task.taskId, occurrence_date: task.occurrenceDate, status: "skipped", moved_start: null, moved_end: null },
      },
    ];
  }
  if (isFirstDay(task)) return [{ op: "deleteTask", id: task.taskId }];
  return [
    { op: "updateTask", id: task.taskId, values: { repeat_until: dayBefore(task.occurrenceDate) } },
    { op: "deleteExceptionsFrom", taskId: task.taskId, from: task.occurrenceDate },
  ];
}

export function planSetDone(task: PlanTask, done: boolean, now: Date): Write[] {
  const status = done ? "done" : "todo";
  const completed_at = done ? iso(now) : null;
  if (task.repeat === "none") return [{ op: "updateTask", id: task.taskId, values: { status, completed_at } }];
  return [{ op: "upsertException", row: { task_id: task.taskId, occurrence_date: task.occurrenceDate, status, completed_at } }];
}

/** +15 min: this day's end moves later (one day only for a repeating task). */
export function planExtend(task: PlanTask, minutes: number): Write[] {
  const end = new Date(task.end.getTime() + minutes * 60000);
  if (task.repeat === "none") return [{ op: "updateTask", id: task.taskId, values: { end_at: iso(end) } }];
  return [
    {
      op: "upsertException",
      row: { task_id: task.taskId, occurrence_date: task.occurrenceDate, moved_start: iso(task.start), moved_end: iso(end) },
    },
  ];
}
