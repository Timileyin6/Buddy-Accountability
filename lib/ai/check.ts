/**
 * Checks every plan the AI proposes before anyone sees it, and again when Keep is tapped.
 * The model's output is never trusted: shape, dates, ownership, overlaps, working hours and the
 * buffer are all checked here. Pure code, so it can be tested without the AI or the database.
 */
import { z } from "zod";
import { freeAfter, type Hours } from "./free-time";
import { fromLocal, toLocal } from "./zoned";

/** One of the user's own task occurrences, as the server loaded it. */
export type OwnTask = {
  taskId: string;
  occurrenceDate: string;
  repeating: boolean;
  title: string;
  color: string;
  isPrivate: boolean;
  done: boolean;
  start: Date;
  end: Date;
};

export type OwnCategory = { id: string; name: string; color: string };

/** A checked change, exactly as stored in ai_proposals.changes. */
export type Change = {
  type: "add" | "move";
  task_id: string;
  /** Moves only: which day of the task */
  occurrence_date: string | null;
  repeating: boolean;
  /** Moves only: where the task was when this was proposed */
  from_start: string | null;
  from_end: string | null;
  start_at: string;
  end_at: string;
  title: string;
  category_id: string | null;
  color: string;
  is_private: boolean;
  /** The user asked for an overlap, so Keep doesn't refuse one */
  overlap_ok: boolean;
};

/** What the user's own words allow (never the model's word for it). */
export type Allowed = { overlap: boolean; anyTime: boolean };

export type CheckContext = {
  now: Date;
  hours: Hours;
  categories: OwnCategory[];
  /** The refs ("t1") the model was given, and the task each stands for */
  refs: Map<string, OwnTask>;
  /** Every task occurrence around the proposed times */
  existing: OwnTask[];
  allowed: Allowed;
  newId: () => string;
};

export type CheckResult = { ok: true; changes: Change[]; overlaps: string[] } | { ok: false; problems: string[] };

const MAX_CHANGES = 20;
const MAX_HOURS = 24;
const MAX_DAYS_AHEAD = 366;
const NO_COLOR = "#5F6368";

const blank = z.string().nullish();
export const proposalShape = z.object({
  changes: z
    .array(z.object({ action: z.enum(["add", "move"]), task: blank, title: blank, category: blank, start: z.string(), end: z.string() }))
    .min(1)
    .max(MAX_CHANGES),
});
export type ProposalInput = z.infer<typeof proposalShape>;

/** Reads the model's text. Null when it isn't JSON of the right shape. */
export function readProposal(args: string): ProposalInput | null {
  try {
    return proposalShape.safeParse(JSON.parse(args)).data ?? null;
  } catch {
    return null;
  }
}

/** The first and last moment a proposal touches, so the tasks around it can be loaded. */
export function proposalRange(input: ProposalInput, tz: string): { from: Date; to: Date } | null {
  const times = input.changes.flatMap((c) => [fromLocal(c.start, tz), fromLocal(c.end, tz)]).filter((d) => d !== null);
  if (times.length === 0) return null;
  const ms = times.map((d) => d.getTime());
  return { from: new Date(Math.min(...ms)), to: new Date(Math.max(...ms)) };
}

export function checkProposal(input: ProposalInput, ctx: CheckContext): CheckResult {
  const problems: string[] = [];
  const changes: Change[] = [];
  const { tz } = ctx.hours;

  input.changes.forEach((c, i) => {
    const bad = (why: string) => void problems.push(`Change ${i + 1}: ${why}`);
    const start = fromLocal(c.start, tz);
    const end = fromLocal(c.end, tz);
    if (!start || !end) return bad("start and end must be real dates and times like 2026-12-30T09:00.");
    const time = { start_at: start.toISOString(), end_at: end.toISOString() };

    if (c.action === "add") {
      const title = c.title?.trim() ?? "";
      if (!title || title.length > 200) return bad("a new task needs a title of up to 200 characters.");
      const category = ctx.categories.find((k) => k.name.toLowerCase() === c.category?.trim().toLowerCase());
      if (!category && ctx.categories.length) return bad(`category must be one of: ${ctx.categories.map((k) => k.name).join(", ")}.`);
      changes.push({
        type: "add",
        task_id: ctx.newId(),
        occurrence_date: null,
        repeating: false,
        from_start: null,
        from_end: null,
        ...time,
        title,
        category_id: category?.id ?? null,
        color: category?.color ?? NO_COLOR,
        is_private: false,
        overlap_ok: ctx.allowed.overlap,
      });
      return;
    }

    const task = c.task ? ctx.refs.get(c.task) : undefined;
    if (!task) return bad("task must be the ref of one of the user's tasks, like t1.");
    changes.push({
      type: "move",
      task_id: task.taskId,
      occurrence_date: task.occurrenceDate,
      repeating: task.repeating,
      from_start: task.start.toISOString(),
      from_end: task.end.toISOString(),
      ...time,
      title: task.title,
      category_id: null,
      color: task.color,
      is_private: task.isPrivate,
      overlap_ok: ctx.allowed.overlap,
    });
  });

  const rules = checkChanges(changes, ctx);
  problems.push(...rules.problems);
  return problems.length ? { ok: false, problems } : { ok: true, changes, overlaps: rules.overlaps };
}

const sameDay = (c: Change, t: OwnTask) => c.type === "move" && c.task_id === t.taskId && c.occurrence_date === t.occurrenceDate;

/** The rules that depend on the calendar and the clock. Run when proposing and again on Keep. */
export function checkChanges(
  changes: Change[],
  ctx: Pick<CheckContext, "now" | "hours" | "existing" | "allowed">,
): { problems: string[]; overlaps: string[] } {
  const problems: string[] = [];
  const overlaps: string[] = [];
  const { now, hours, existing, allowed } = ctx;
  // Private tasks' names must not reach the model, and these messages do.
  const name = (t: { title: string; is_private?: boolean; isPrivate?: boolean }) => (t.is_private || t.isPrivate ? "Busy" : `"${t.title}"`);
  const seen = new Set<string>();

  for (const c of changes) {
    const start = new Date(c.start_at);
    const end = new Date(c.end_at);
    const bad = (why: string) => void problems.push(`${name(c)}: ${why}`);

    if (end <= start) bad("the end must be after the start.");
    else if (end.getTime() - start.getTime() > MAX_HOURS * 3_600_000) bad("a task can't be longer than 24 hours.");
    if (start < now) bad(`that time has passed. It is now ${toLocal(now, hours.tz)}.`);
    if (start.getTime() - now.getTime() > MAX_DAYS_AHEAD * 86_400_000) bad("that is more than a year ahead.");

    if (!allowed.anyTime) {
      const [startDate, from] = toLocal(start, hours.tz).split("T");
      const [endDate, to] = toLocal(end, hours.tz).split("T");
      if (startDate !== endDate || from < hours.workStart || to > hours.workEnd) {
        bad(`keep it between ${hours.workStart} and ${hours.workEnd}.`);
      }
    }

    if (c.type === "move") {
      const key = `${c.task_id}_${c.occurrence_date}`;
      if (seen.has(key)) bad("it is in the plan twice.");
      seen.add(key);
      if (c.start_at === c.from_start && c.end_at === c.from_end) bad("it is already at that time.");
      if (new Date(c.from_end!) <= now) bad("it is already over, so it can't be moved.");
      if (existing.some((t) => sameDay(c, t) && t.done)) bad("it is already done, so it can't be moved.");
    }
  }

  // Everything that will be in the calendar: tasks that stay, then the plan.
  const stays = existing.filter((t) => !t.done && !changes.some((c) => sameDay(c, t)));
  const placed = changes.map((c) => ({ start: new Date(c.start_at), end: new Date(c.end_at), label: name(c), title: c.title }));
  placed.forEach((p, i) => {
    const others = [...stays.map((t) => ({ start: t.start, end: t.end, label: name(t), title: t.title })), ...placed.slice(0, i)];
    for (const o of others) {
      if (p.start < o.end && o.start < p.end) {
        if (allowed.overlap) overlaps.push(`${p.title} overlaps ${o.title}.`);
        else problems.push(`${p.label} overlaps ${o.label} (${toLocal(o.start, hours.tz)} to ${toLocal(o.end, hours.tz)}).`);
      } else if (hours.buffer && !allowed.anyTime) {
        const [first, second] = p.start < o.start ? [p, o] : [o, p];
        if (second.start.getTime() < freeAfter(first, true)) {
          problems.push(`Leave 10 minutes free between ${first.label} and ${second.label}.`);
        }
      }
    }
  });
  return { problems, overlaps };
}

const OVERLAP = /\b(overlap\w*|same time|at once|double[- ]?book\w*|clash\w*|on top of)\b/i;
const NO_OVERLAP = /\b(no|not|don'?t|do not|without|avoid|never)\b[^.!?]*\b(overlap|clash|double)/i;
const YES = /^\s*(yes|yeah|yep|ok|okay|sure|fine|go ahead|that'?s fine)\b/i;
const TIME = /\b\d{1,2}(:\d{2})?\s*(am|pm)\b|\b\d{1,2}:\d{2}\b|\b(at|from|until|till)\s+\d{1,2}\b|\b(early|late|evening|night|tonight|midnight|dawn)\b/i;

/**
 * Overlaps are allowed only when the user asked for one, or said yes to a question about one.
 * Naming a time ("dinner at 9 PM") allows times outside working hours and without the buffer.
 */
export function allowedBy(message: string, lastReply: string): Allowed {
  const agreed = YES.test(message);
  const wants = (text: string) => OVERLAP.test(text) && !NO_OVERLAP.test(text);
  return {
    overlap: wants(message) || (agreed && lastReply.includes("?") && wants(lastReply)),
    anyTime: TIME.test(message) || (agreed && TIME.test(lastReply)),
  };
}
