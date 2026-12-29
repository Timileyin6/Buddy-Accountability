/**
 * What the suggestion buttons on Profile propose: a plan of moves, worked out in code (no AI).
 * The user still decides with Keep / Undo, like any plan from the assistant. Pure functions.
 */
import { z } from "zod";
import type { Change, OwnTask } from "@/lib/ai/check";
import { BUFFER_MINUTES, freeAfter, freeTime, type Hours, type Span } from "@/lib/ai/free-time";
import { toLocal } from "@/lib/ai/zoned";

const windowShape = z.union([
  z.enum(["morning", "afternoon"]),
  z.object({ from: z.int().min(0).max(23), to: z.int().min(1).max(24) }).refine((w) => w.from < w.to),
]);

/** What a button sends to the server. */
export const planRequest = z.union([
  z.object({ type: z.literal("move"), categoryId: z.uuid(), window: windowShape }),
  z.object({ type: z.literal("move"), title: z.string().min(1).max(200), window: windowShape }),
  z.object({ type: z.literal("longer"), categoryId: z.uuid(), minutes: z.int().min(5).max(120) }),
]);
export type PlanRequest = z.infer<typeof planRequest>;

type Task = OwnTask & { categoryId: string | null };
/** Only tasks starting before `until` are changed. */
type Context = { tasks: Task[]; now: Date; hours: Hours; until: Date };

const MIN = 60_000;
const MAX_CHANGES = 20;
const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function change(t: Task, to: Span): Change {
  return {
    type: "move",
    task_id: t.taskId,
    occurrence_date: t.occurrenceDate,
    repeating: t.repeating,
    from_start: t.start.toISOString(),
    from_end: t.end.toISOString(),
    start_at: to.start.toISOString(),
    end_at: to.end.toISOString(),
    title: t.title,
    category_id: null,
    color: t.color,
    is_private: t.isPrivate,
    overlap_ok: false,
  };
}

/** Changes for a button; empty when nothing fits. `tasks` are the coming days' tasks. */
export function planSuggestion(req: PlanRequest, { tasks, now, hours, until }: Context): Change[] {
  const targets = tasks.filter(
    (t) => !t.done && t.start > now && t.start < until && ("title" in req ? t.title.toLowerCase() === req.title.toLowerCase() : t.categoryId === req.categoryId),
  );
  const open = tasks.filter((t) => !t.done);
  const changes = req.type === "longer" ? longer(targets, open, req.minutes, hours) : moves(targets, open, req.window, hours, now);
  return changes.slice(0, MAX_CHANGES);
}

/** Each task to the first free time that starts in the window on its own day. The others stay. */
function moves(targets: Task[], open: Task[], window: Extract<PlanRequest, { type: "move" }>["window"], hours: Hours, now: Date): Change[] {
  const [workStart, workEnd] = [minutesOf(hours.workStart), minutesOf(hours.workEnd)];
  const named = typeof window === "string";
  const from = window === "morning" ? workStart : window === "afternoon" ? Math.max(12 * 60, workStart) : window.from * 60;
  const to = window === "morning" ? 12 * 60 : window === "afternoon" ? workEnd : window.to * 60;
  const startsIn = (d: Date) => {
    const m = minutesOf(toLocal(d, hours.tz).slice(11));
    // Mornings and afternoons are judged by noon alone: a 7 AM task is a morning task already.
    return window === "morning" ? m < to : window === "afternoon" ? m >= 12 * 60 : m >= from && m < to;
  };
  const busy = new Map<Task, Span>(open.map((t) => [t, t]));
  const out: Change[] = [];
  for (const t of targets) {
    if (startsIn(t.start)) continue;
    const length = t.end.getTime() - t.start.getTime();
    const needed = length / MIN + (hours.buffer && length > 60 * MIN ? BUFFER_MINUTES : 0);
    // A long task only has to start in the window. Named windows stay inside working hours.
    const close = Math.min(named ? workEnd : Math.max(workEnd, to), to + Math.ceil(needed), 24 * 60 - 1);
    if (close <= from) continue;
    const others = [...busy].filter(([k]) => k !== t).map(([, span]) => span);
    const date = toLocal(t.start, hours.tz).slice(0, 10);
    const slot = freeTime(others, date, date, needed, { ...hours, workStart: clock(from), workEnd: clock(close) }, now)[0];
    if (!slot || minutesOf(toLocal(slot.start, hours.tz).slice(11)) >= to) continue;
    const span = { start: slot.start, end: new Date(slot.start.getTime() + length) };
    busy.set(t, span);
    out.push(change(t, span));
  }
  return out;
}

/** Each task ends `minutes` later, where that leaves the next task alone and stays in working hours. */
function longer(targets: Task[], open: Task[], minutes: number, hours: Hours): Change[] {
  return targets.flatMap((t) => {
    const span = { start: t.start, end: new Date(t.end.getTime() + minutes * MIN) };
    const until = freeAfter(span, hours.buffer);
    if (open.some((o) => o !== t && o.start.getTime() < until && o.end > t.start)) return [];
    const [startDate] = toLocal(span.start, hours.tz).split("T");
    const [endDate, end] = toLocal(span.end, hours.tz).split("T");
    const wasLate = toLocal(t.end, hours.tz).slice(11) > hours.workEnd;
    if (startDate !== endDate || (end > hours.workEnd && !wasLate)) return [];
    return [change(t, span)];
  });
}
