/**
 * Focus timer as a small state machine. Times come from timestamps (Date.now()), not from
 * counting ticks, so the clock stays right when the phone locks or the tab sleeps.
 *
 *   focus ──(time up or End)──▶ done ──(Take a 5 min break)──▶ break ──(time up or End)──▶ focus
 *
 * After a break the focus timer continues with the time that was left (DECISIONS → Take a
 * 5 min break). If none was left, it starts again at the full length.
 */
export type Phase = "focus" | "break" | "done";

export type TimerState = {
  phase: Phase;
  /** Length of the current phase in seconds (grows with +5) */
  total: number;
  /** Seconds left when paused */
  left: number;
  running: boolean;
  /** When the current phase ends, while running (ms) */
  endsAt: number | null;
  /** Focus seconds left when focus stopped (to continue after a break) */
  focusLeft: number;
  /** Seconds actually focused so far */
  focused: number;
  /** The focus length the timer started with */
  fullLength: number;
};

export const BREAK_SECONDS = 5 * 60;

export function initTimer(seconds: number): TimerState {
  return { phase: "focus", total: seconds, left: seconds, running: false, endsAt: null, focusLeft: seconds, focused: 0, fullLength: seconds };
}

export function remaining(s: TimerState, now: number): number {
  if (s.phase === "done") return 0;
  if (!s.running || s.endsAt === null) return s.left;
  return Math.max(0, Math.round((s.endsAt - now) / 1000));
}

export function play(s: TimerState, now: number): TimerState {
  if (s.running || s.phase === "done") return s;
  return { ...s, running: true, endsAt: now + s.left * 1000 };
}

export function pause(s: TimerState, now: number): TimerState {
  if (!s.running) return s;
  return { ...s, running: false, endsAt: null, left: remaining(s, now) };
}

export function addFive(s: TimerState): TimerState {
  if (s.phase === "done") return s;
  return {
    ...s,
    total: s.total + 300,
    left: s.left + 300,
    endsAt: s.endsAt === null ? null : s.endsAt + 300_000,
  };
}

/** End now: focus → done (keeping the time left), break → back to focus. */
export function end(s: TimerState, now: number): TimerState {
  const left = remaining(s, now);
  if (s.phase === "focus") {
    return { ...s, phase: "done", running: false, endsAt: null, left: 0, focusLeft: left, focused: s.focused + (s.total - left) };
  }
  if (s.phase === "break") {
    const next = s.focusLeft > 0 ? s.focusLeft : s.fullLength;
    return { ...s, phase: "focus", total: next, left: next, focusLeft: next, running: true, endsAt: now + next * 1000 };
  }
  return s;
}

export function takeBreak(s: TimerState, now: number): TimerState {
  return { ...s, phase: "break", total: BREAK_SECONDS, left: BREAK_SECONDS, running: true, endsAt: now + BREAK_SECONDS * 1000 };
}

/**
 * Call on every tick: moves on when the time is up. The change happens at the moment the time
 * ran out (not "now"), so after a long sleep a break that ended an hour ago restarts focus from
 * then. Call again until nothing changes (focusSession.advance does).
 */
export function tick(s: TimerState, now: number): TimerState {
  if (!s.running || s.endsAt === null || remaining(s, now) > 0) return s;
  return end(s, Math.min(now, s.endsAt));
}

/** "You focused for N minutes": at least 1. */
export function focusedMinutes(s: TimerState): number {
  return Math.max(1, Math.round(s.focused / 60));
}
