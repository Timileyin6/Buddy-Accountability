/**
 * Rules from DESIGN_SPEC → Behaviours, as pure functions so they can be tested.
 * - Happening now = the task whose start ≤ now < end. Progress = elapsed / duration.
 * - Up next = the rest of today's tasks after now, in time order.
 */
import { isSameDay } from "date-fns";
import type { Task } from "./types";

export function byStart<T extends Pick<Task, "start">>(a: T, b: T): number {
  return a.start.getTime() - b.start.getTime();
}

export function tasksOnDay<T extends Pick<Task, "start">>(tasks: T[], day: Date): T[] {
  return tasks.filter((t) => isSameDay(t.start, day)).sort(byStart);
}

/** If two tasks overlap now, the one that started first. */
export function happeningNow<T extends Pick<Task, "start" | "end" | "done">>(tasks: T[], now: Date): T | null {
  return [...tasks].sort(byStart).find((t) => !t.done && t.start <= now && now < t.end) ?? null;
}

export function upNext<T extends Pick<Task, "start" | "done">>(tasks: T[], now: Date): T[] {
  return tasksOnDay(tasks, now).filter((t) => t.start > now && !t.done);
}

/** 0 to 1 */
export function progress(task: Pick<Task, "start" | "end">, now: Date): number {
  const total = task.end.getTime() - task.start.getTime();
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, (now.getTime() - task.start.getTime()) / total));
}

/** Whole minutes until the end, never negative. */
export function minutesLeft(task: Pick<Task, "end">, now: Date): number {
  return Math.max(0, Math.round((task.end.getTime() - now.getTime()) / 60000));
}

/**
 * Focus timer length in seconds (DECISIONS → Focus timer length): the task's length,
 * or the time left if it has already started.
 */
export function focusSeconds(task: Pick<Task, "start" | "end">, now: Date): number {
  const from = now > task.start && now < task.end ? now : task.start;
  return Math.max(60, Math.round((task.end.getTime() - from.getTime()) / 1000));
}

/**
 * Quick start (DECISIONS): the next free slot today of `minutes`, starting at the next
 * half hour after now and skipping past tasks that overlap. With `buffer`, leave 10 minutes
 * free after any task longer than an hour.
 */
export function nextFreeSlot(
  tasks: Pick<Task, "start" | "end">[],
  now: Date,
  minutes: number,
  buffer = false,
): { start: Date; end: Date } {
  const start = new Date(now);
  start.setSeconds(0, 0);
  start.setMinutes(start.getMinutes() <= 30 && start.getMinutes() > 0 ? 30 : start.getMinutes() === 0 ? 0 : 60);
  const today = tasksOnDay(tasks, now);
  let s = start;
  for (let guard = 0; guard < 100; guard++) {
    const e = new Date(s.getTime() + minutes * 60000);
    const clash = today.find((t) => {
      const long = t.end.getTime() - t.start.getTime() > 3600000;
      const tEnd = new Date(t.end.getTime() + (buffer && long ? 10 * 60000 : 0));
      return t.start < e && s < tEnd;
    });
    if (!clash) return { start: s, end: e };
    const long = clash.end.getTime() - clash.start.getTime() > 3600000;
    s = new Date(clash.end.getTime() + (buffer && long ? 10 * 60000 : 0));
  }
  return { start: s, end: new Date(s.getTime() + minutes * 60000) };
}

/**
 * Desktop task search (DECISIONS → Task search): titles and notes, case ignored.
 * A repeating task matches once: its next time from now, or its latest if all are past.
 */
export function searchTasks<T extends Pick<Task, "title" | "notes" | "start" | "end">>(
  tasks: T[],
  query: string,
  now: Date,
  limit = 6,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const best = new Map<string, T>();
  for (const t of tasks) {
    if (!t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) continue;
    const have = best.get(t.title);
    const upcoming = t.end >= now;
    if (
      !have ||
      (upcoming && (have.end < now || t.start < have.start)) ||
      (!upcoming && have.end < now && t.start > have.start)
    ) {
      best.set(t.title, t);
    }
  }
  return [...best.values()].sort(byStart).slice(0, limit);
}

/** Quick start chips (EmptyHome) → the category each adds to, by name (DECISIONS → Quick start). */
export const QUICK_START: { label: string; category: string }[] = [
  { label: "Morning routine", category: "Personal" },
  { label: "Study block", category: "Research" },
  { label: "Gym", category: "Health" },
  { label: "Class", category: "Classes" },
  { label: "Read", category: "Study" },
  { label: "Plan tomorrow", category: "Work" },
];

/**
 * Home shows its empty state (DECISIONS → Tasks and Home) when there are no tasks today, not
 * counting tasks added from Quick start on this visit, so the chips can be tapped on and off.
 */
export function homeIsEmpty<T extends Pick<Task, "start"> & { taskId: string }>(
  tasks: T[],
  now: Date,
  quickTaskIds: Iterable<string>,
): boolean {
  const quick = new Set(quickTaskIds);
  return tasksOnDay(tasks, now).every((t) => quick.has(t.taskId));
}
