"use client";

/**
 * The focus timer's state in the browser (localStorage, one entry per task occurrence), so it
 * survives a reload, a locked phone or a tab the browser put to sleep. The clock always comes
 * from timestamps (lib/utils/focus-timer.ts). Every change also saves the focus_sessions rows
 * it produced (store → saveFocus).
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { advance, parseRun, start, step, type FocusAction, type FocusRun, type Step } from "@/lib/utils/focus-session";
import { useActions } from "./store";

const PREFIX = "buddy.focus.";
const newId = () => crypto.randomUUID();

/** Runs read or written this visit (also the closed ones, so a page that is leaving keeps its screen). */
const cache = new Map<string, FocusRun>();
const listeners = new Set<() => void>();

function read(key: string): FocusRun | null {
  const hit = cache.get(key);
  if (hit) return hit;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PREFIX + key);
  } catch {
    // Storage blocked (some private modes): the timer still works until the page reloads.
  }
  const run = parseRun(raw, Date.now());
  if (run) cache.set(key, run);
  return run;
}

function write(key: string, run: FocusRun) {
  cache.set(key, run);
  try {
    if (run.closed) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, JSON.stringify(run));
  } catch {
    // See read().
  }
  listeners.forEach((l) => l());
}

type Save = (s: Step) => void;

function commit(key: string, prev: FocusRun | null, s: Step, save: Save) {
  if (s.run !== prev) write(key, s.run);
  save(s);
}

/** Continues the saved timer of this occurrence, or starts a new one of `seconds`. */
function open(key: string, seconds: number, save: Save) {
  const now = Date.now();
  const prev = read(key);
  const live = prev && !prev.closed ? prev : null;
  commit(key, prev, live ? advance(live, now, newId) : start(seconds, now, newId), save);
}

function act(key: string, action: FocusAction, save: Save) {
  const prev = read(key);
  if (prev) commit(key, prev, step(prev, action, Date.now(), newId), save);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The focus timer of one task occurrence. Opening the page continues the saved timer (or starts
 * one of `seconds`); `now` moves on twice a second, and at once when the tab is shown again.
 * `run` is null for a moment on the very first open.
 */
export function useFocusRun(task: { id: string; taskId: string; occurrenceDate: string }, seconds: number) {
  const { saveFocus } = useActions();
  const { id: key, taskId, occurrenceDate } = task;
  const run = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const save: Save = (s) => saveFocus({ taskId, occurrenceDate }, s.rows);
    // Runs again when the page is shown again (Next keeps pages hidden in the background), and a
    // timer closed meanwhile then starts fresh. Opening twice in a row changes nothing.
    open(key, seconds, save);
    const update = () => {
      setNow(Date.now());
      act(key, "tick", save);
    };
    const iv = setInterval(update, 500);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("pageshow", update);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("pageshow", update);
    };
  }, [key, taskId, occurrenceDate, seconds, saveFocus]);

  return {
    run,
    now,
    /** A button: play, pause, +5, End, take a break, or close (stop and save). */
    act: (action: Exclude<FocusAction, "tick">) => {
      setNow(Date.now());
      act(key, action, (s) => saveFocus({ taskId, occurrenceDate }, s.rows));
    },
  };
}
