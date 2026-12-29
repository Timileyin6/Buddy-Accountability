/**
 * "Suggestions for you" on Profile: simple rules over the last 4 weeks, no AI (rules: DECISIONS →
 * Profile). Pure functions. A suggestion only shows when there is enough history AND its button
 * has something to do. What the moving buttons do is worked out in suggestion-plans.ts.
 */
import { addDays, format, startOfDay, subDays } from "date-fns";
import { plannedStart } from "./task-plans";
import type { Suggestion, TaskView } from "./types";

export const HISTORY_DAYS = 28;
/** The buttons plan this many days ahead */
export const AHEAD_DAYS = 7;

const WINDOW_HOURS = 2;
const FOCUS_MIN_TASKS = 5;
const FOCUS_MIN_OTHERS = 3;
/** The window must beat the rest of the day by this much, or "best" means nothing. */
const FOCUS_MIN_LEAD = 0.1;
const SLIP_MIN = 2;
const OVER_MIN_TIMES = 3;
const OVER_MIN_MINUTES = 10;

/** Seconds on the focus timer per occurrence key (Task.id) */
export type FocusTotals = Record<string, number>;

const minutes = (ms: number) => Math.round(ms / 60_000);
const length = (t: Pick<TaskView, "start" | "end">) => minutes(t.end.getTime() - t.start.getTime());

/** Tasks a button could still move: not done, starting after now, within the next days. */
function upcoming(tasks: TaskView[], now: Date): TaskView[] {
  const last = addDays(startOfDay(now), AHEAD_DAYS);
  return tasks.filter((t) => !t.done && t.start > now && t.start < last);
}

export function buildSuggestions(tasks: TaskView[], focus: FocusTotals, now: Date, autoBuffer: boolean): Suggestion[] {
  const from = subDays(startOfDay(now), HISTORY_DAYS);
  const next = upcoming(tasks, now);
  const past = tasks.filter((t) => t.start >= from && t.end <= now);
  return [bestHours(past, next), slipping(tasks, from, now, next), runningOver(past, focus, next, autoBuffer)].filter((s) => s !== null);
}

/** "9 and 11 AM", "11 AM and 1 PM" */
export function windowLabel(from: number, to: number): string {
  const h = (n: number) => String(n % 12 || 12);
  const half = (n: number) => (n % 24 < 12 ? "AM" : "PM");
  return half(from) === half(to) ? `${h(from)} and ${h(to)} ${half(to)}` : `${h(from)} ${half(from)} and ${h(to)} ${half(to)}`;
}

/** "Research" → "research" inside a sentence, but "CFA" and "UPS class" stay as they are. */
const inSentence = (name: string) => (/^[A-Z][a-z]+$/.test(name) ? name.toLowerCase() : name);

/** The 2 hours in which the largest share of tasks gets finished. */
function bestHours(past: TaskView[], next: TaskView[]): Suggestion | null {
  const share = (list: TaskView[]) => list.filter((t) => t.done).length / list.length;
  let best: { from: number; tasks: TaskView[]; share: number; others: number } | null = null;
  for (let from = 0; from <= 24 - WINDOW_HOURS; from++) {
    const inside = (t: TaskView) => t.start.getHours() >= from && t.start.getHours() < from + WINDOW_HOURS;
    const here = past.filter(inside);
    const rest = past.filter((t) => !inside(t));
    if (here.length < FOCUS_MIN_TASKS || rest.length < FOCUS_MIN_OTHERS) continue;
    const s = share(here);
    const others = share(rest);
    if (s - others < FOCUS_MIN_LEAD) continue;
    // On a tie the later window: tasks that all start at 9 say "9 and 11", not "8 and 10".
    if (!best || s > best.share || (s === best.share && here.length >= best.tasks.length)) best = { from, tasks: here, share: s, others };
  }
  if (!best) return null;
  const { from } = best;
  const to = from + WINDOW_HOURS;

  // Move the kind of task with the most time planned outside that window.
  const outside = new Map<string, { task: TaskView; time: number }>();
  for (const t of next) {
    if (!t.category.id || (t.start.getHours() >= from && t.start.getHours() < to)) continue;
    outside.set(t.category.id, { task: t, time: (outside.get(t.category.id)?.time ?? 0) + length(t) });
  }
  const top = [...outside.values()].sort((a, b) => b.time - a.time)[0];
  if (!top) return null;
  const { category } = top.task;
  const body = `You finished ${best.tasks.filter((t) => t.done).length} of ${best.tasks.length} tasks that started in that window, and ${Math.round(best.others * 100)}% at other times. Move ${inSentence(category.name)} there.`;
  const title = `You focus best between ${windowLabel(from, to)}`;
  return {
    id: "focus",
    color: category.color,
    title,
    desktopTitle: title,
    body,
    cta: `Reschedule ${inSentence(category.name)}`,
    action: { type: "move", categoryId: category.id, window: { from, to } },
  };
}

/** The task (by name) that was most often not done, or moved later. Today isn't judged until it's over. */
function slipping(tasks: TaskView[], from: Date, now: Date, next: TaskView[]): Suggestion | null {
  const first = format(from, "yyyy-MM-dd");
  const today = format(now, "yyyy-MM-dd");
  const groups = new Map<string, { slipped: TaskView[]; total: number }>();
  for (const t of tasks) {
    if (t.occurrenceDate < first || t.occurrenceDate >= today) continue;
    const movedLater = t.repeat !== "none" && t.start > plannedStart(t);
    // Still running since yesterday: too early to say.
    if (!movedLater && t.end > now) continue;
    const g = groups.get(t.title.toLowerCase()) ?? { slipped: [], total: 0 };
    g.total++;
    if (movedLater || !t.done) g.slipped.push(t);
    groups.set(t.title.toLowerCase(), g);
  }
  const worst = [...groups.entries()]
    .filter(([, g]) => g.slipped.length >= SLIP_MIN && g.slipped.length * 2 >= g.total)
    .sort(([, a], [, b]) => b.slipped.length - a.slipped.length || b.slipped.length / b.total - a.slipped.length / a.total);

  for (const [name, g] of worst) {
    // The time of day it was planned for (the middle one).
    const hours = g.slipped.map((t) => (t.repeat === "none" ? t.start : plannedStart(t)).getHours()).sort((a, b) => a - b);
    const usual = hours[Math.floor(hours.length / 2)];
    const toMorning = usual >= 12;
    const movable = next.filter((t) => t.title.toLowerCase() === name && t.start.getHours() >= 12 === toMorning);
    if (!movable.length) continue;
    const { title, category } = movable[0];
    const count = `${title} slipped ${g.slipped.length} of ${g.total} times`;
    const part = usual < 12 ? "Morning" : usual < 17 ? "Afternoon" : "Evening";
    return {
      id: "slip",
      color: category.color,
      title: `${count} in the last 4 weeks`,
      desktopTitle: count,
      body: `${part} sessions keep getting pushed. Try ${toMorning ? "a morning" : "an afternoon"} slot instead.`,
      cta: toMorning ? "Try mornings" : "Try afternoons",
      action: { type: "move", title, window: toMorning ? "morning" : "afternoon" },
    };
  }
  return null;
}

/** Minutes a task went past its planned length: made longer that day, or by its focus timer. */
export function minutesOver(t: TaskView, focusSeconds: number): number {
  const planned = t.repeat === "none" ? length(t) : minutes(t.seriesEnd.getTime() - t.seriesStart.getTime());
  return Math.max(0, length(t) - planned, Math.round(focusSeconds / 60) - planned);
}

/** The category whose tasks most often run over. */
function runningOver(past: TaskView[], focus: FocusTotals, next: TaskView[], autoBuffer: boolean): Suggestion | null {
  const groups = new Map<string, { task: TaskView; over: number }[]>();
  for (const task of past) {
    const over = minutesOver(task, focus[task.id] ?? 0);
    // A minute or two on the timer isn't running over.
    if (over < 5 || !task.category.id) continue;
    groups.set(task.category.id, [...(groups.get(task.category.id) ?? []), { task, over }]);
  }
  for (const list of [...groups.values()].sort((a, b) => b.length - a.length)) {
    const average = Math.round(list.reduce((n, x) => n + x.over, 0) / list.length / 5) * 5;
    if (list.length < OVER_MIN_TIMES || average < OVER_MIN_MINUTES) continue;
    const { category } = list[0].task;
    const base = {
      id: "over",
      color: category.color,
      title: `${category.name} tasks run ${average} min over`,
      desktopTitle: `${category.name} tasks run ${average} min over`,
    };
    const times = `This happened ${list.length} times in the last 4 weeks.`;
    // The buffer only follows tasks longer than an hour, so it can't help shorter ones.
    if (!autoBuffer && list.every((x) => length(x.task) > 60)) {
      return {
        ...base,
        body: `${times} Buddy can leave 10 minutes free after tasks longer than an hour when it plans your day.`,
        cta: "Add buffers",
        action: { type: "buffer" },
      };
    }
    if (!next.some((t) => t.category.id === category.id)) continue;
    return {
      ...base,
      body: `${times} Give the next ones more time so the rest of your day stays on track.`,
      cta: "Plan more time",
      action: { type: "longer", categoryId: category.id, minutes: Math.min(average, 120) },
    };
  }
  return null;
}
