/**
 * The focus timer (focus-timer.ts) plus the focus_sessions rows it produces. Pure functions:
 * each one takes the current run and the time, and returns the next run and the rows to save.
 *
 * - One row per phase: a focus phase is a `focus` row, a break is a `break` row. The completion
 *   screen ("Nice work") has no row of its own.
 * - Every row is sent whole each time (upsert by id), so a save that failed is put right by the
 *   next one, and sending the same row twice does no harm.
 * - A run is kept in the browser's storage (lib/data/focus.ts), so a reload or a phone that
 *   locked for an hour picks up where it was. `advance` catches up on any phases that ended
 *   while the page was asleep, at the moment they ended.
 */
import { addFive, end, initTimer, pause, play, remaining, takeBreak, tick, type TimerState } from "./focus-timer";

export type SessionKind = "focus" | "break";

/** One focus_sessions row as the timer sees it (the task and user are added when saving). */
export type SessionRow = {
  id: string;
  kind: SessionKind;
  startedAt: string;
  /** When it was last paused, or null while running */
  pausedAt: string | null;
  endedAt: string | null;
  /** The phase length, including any +5 */
  plannedSeconds: number;
  /** Seconds actually counted down so far (focused, or on a break) */
  focusedSeconds: number;
};

type Session = { id: string; kind: SessionKind; startedAt: number; pausedAt: number | null };

export type FocusRun = {
  v: 1;
  timer: TimerState;
  /** The row for the current phase; null on the completion screen */
  session: Session | null;
  /** Last change (ms), to forget an old completion screen */
  updatedAt: number;
  /** Closed or marked as done: kept on screen while the page leaves, but never continued */
  closed?: true;
};

export type FocusAction = "play" | "pause" | "addFive" | "end" | "takeBreak" | "tick" | "close";

export type Step = { run: FocusRun; rows: SessionRow[] };

/** A completion screen older than this is forgotten: Start focus then starts a new timer. */
export const FORGET_DONE_AFTER_MS = 12 * 60 * 60 * 1000;

const iso = (ms: number) => new Date(ms).toISOString();

function row(session: Session, timer: TimerState, at: number, endedAt: number | null): SessionRow {
  return {
    id: session.id,
    kind: session.kind,
    startedAt: iso(session.startedAt),
    pausedAt: session.pausedAt === null ? null : iso(session.pausedAt),
    endedAt: endedAt === null ? null : iso(endedAt),
    plannedSeconds: timer.total,
    focusedSeconds: Math.max(0, timer.total - remaining(timer, at)),
  };
}

/** A new timer of `seconds`, running from `now` (the designs show it running straight away). */
export function start(seconds: number, now: number, newId: () => string): Step {
  const timer = play(initTimer(seconds), now);
  const session: Session = { id: newId(), kind: "focus", startedAt: now, pausedAt: null };
  return { run: { v: 1, timer, session, updatedAt: now }, rows: [row(session, timer, now, null)] };
}

/** Phase change at `at`: closes the old row and opens one for the new phase (none for "done"). */
function transition(run: FocusRun, next: TimerState, at: number, newId: () => string): Step {
  const rows: SessionRow[] = [];
  if (run.session) rows.push(row(run.session, run.timer, at, at));
  const session: Session | null =
    next.phase === "done" ? null : { id: newId(), kind: next.phase, startedAt: at, pausedAt: null };
  if (session) rows.push(row(session, next, at, null));
  return { run: { ...run, timer: next, session, updatedAt: at }, rows };
}

/** Catches up to `now`: every phase whose time ran out ends at the moment it ran out. */
export function advance(run: FocusRun, now: number, newId: () => string): Step {
  let cur = run;
  const rows: SessionRow[] = [];
  for (;;) {
    const next = tick(cur.timer, now);
    if (next === cur.timer || cur.timer.endsAt === null) break;
    const s = transition(cur, next, Math.min(now, cur.timer.endsAt), newId);
    cur = s.run;
    rows.push(...s.rows);
  }
  return { run: cur, rows };
}

/** One button (or the clock): the next run and the rows to save. Unchanged → the same run object. */
export function step(run: FocusRun, action: FocusAction, now: number, newId: () => string): Step {
  if (run.closed) return { run, rows: [] };
  if (action === "close") {
    const rows = run.session ? [row(run.session, run.timer, now, now)] : [];
    return { run: { ...run, closed: true, updatedAt: now }, rows };
  }

  // Catch up first, so a tap just after waking up acts on the right phase.
  const caught = advance(run, now, newId);
  if (action === "tick") return caught;
  const done = (s: Step): Step => ({ run: s.run, rows: [...caught.rows, ...s.rows] });
  const cur = caught.run;
  const { timer, session } = cur;

  switch (action) {
    case "play":
    case "pause":
    case "addFive": {
      if (!session) return caught;
      const next = action === "play" ? play(timer, now) : action === "pause" ? pause(timer, now) : addFive(timer);
      if (next === timer) return caught;
      const pausedAt = action === "pause" ? now : action === "play" ? null : session.pausedAt;
      const s = { ...session, pausedAt };
      return done({ run: { ...cur, timer: next, session: s, updatedAt: now }, rows: [row(s, next, now, null)] });
    }
    case "end":
      if (timer.phase === "done") return caught;
      return done(transition(cur, end(timer, now), now, newId));
    case "takeBreak":
      if (timer.phase !== "done") return caught;
      return done(transition(cur, takeBreak(timer, now), now, newId));
  }
}

/**
 * Reads a run saved in the browser's storage. Anything that isn't a run we wrote, a closed run,
 * or a completion screen older than FORGET_DONE_AFTER_MS gives null (start a new timer).
 */
export function parseRun(raw: string | null, now: number): FocusRun | null {
  if (!raw) return null;
  try {
    const run = JSON.parse(raw) as FocusRun;
    const t = run?.timer;
    if (run?.v !== 1 || !t || typeof t.total !== "number" || typeof t.left !== "number" || run.closed) return null;
    if (!["focus", "break", "done"].includes(t.phase)) return null;
    if (t.phase === "done" && now - run.updatedAt > FORGET_DONE_AFTER_MS) return null;
    return run;
  } catch {
    return null;
  }
}
