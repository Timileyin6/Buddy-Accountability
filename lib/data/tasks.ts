/**
 * Tasks, steps, categories and settings in the database (browser only). RLS makes every query
 * the signed-in user's own rows. Task dates come ONLY from expand_tasks (DESIGN_SPEC → Repeating tasks).
 * Each function throws an Error with a friendly message when something fails.
 */
import type { OccurrenceRow, TableUpdate } from "./db";
import { occurrenceKey, type CategoryRow, type ProfileRow, type TaskRowWithSteps } from "./rows";
import { hasPassword } from "./auth-rules";
import { browserClient } from "./supabase/browser";
import type { Write } from "./task-plans";
import type { SessionRow } from "@/lib/utils/focus-session";
import type { FocusTotals } from "./suggestions";
import type { Streak } from "./types";

const SAVE_FAILED = "Couldn't save that. Check your connection and try again.";
const FOCUS_SAVE_FAILED = "Couldn't save your focus time. Check your connection; the timer keeps going.";
const PROFILE_FAILED = "Couldn't load all of your profile. Check your connection and reload the page.";
const LOAD_FAILED = "Couldn't load your tasks. Check your connection and reload the page.";

/** For a write: throws the friendly message if it failed. */
function check(res: { error: unknown }, message = SAVE_FAILED): void {
  if (res.error) {
    console.error(res.error);
    throw new Error(message);
  }
}

/** For a read: the rows, or the friendly message if it failed. */
function rows<T>(res: { data: T | null; error: unknown }, message = LOAD_FAILED): T {
  check(res, message);
  if (res.data === null) throw new Error(message);
  return res.data;
}

/** Supabase returns at most 1000 rows at a time, without saying so: this asks until it has them all. */
const PAGE = 1000;
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, message = LOAD_FAILED): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const part = rows(await page(out.length, out.length + PAGE - 1), message);
    out.push(...part);
    if (part.length < PAGE) return out;
  }
}

export type Account = { userId: string; hasPassword: boolean; profile: ProfileRow; categories: CategoryRow[] };

/** The user id in this device's saved session (no request, unless the session must be refreshed). */
export async function sessionUserId(): Promise<string | null> {
  const { data } = await browserClient().auth.getSession();
  return data.session?.user.id ?? null;
}

const loadProfile = (userId: string) =>
  Promise.all([
    browserClient().from("profiles").select("*").eq("id", userId).single(),
    browserClient().from("categories").select("*").order("position").order("created_at"),
  ]);

/**
 * The signed-in user's profile and categories, or null when nobody is signed in.
 * `sessionUser` (sessionUserId) lets them load while Supabase confirms who is signed in.
 */
export async function loadAccount(sessionUser: string | null): Promise<Account | null> {
  const early = sessionUser ? loadProfile(sessionUser) : null;
  early?.catch(() => {});
  const { data, error } = await browserClient().auth.getUser();
  if (!data.user) {
    // No connection (or a server problem) is not the same as being signed out.
    if (error && (error.name === "AuthRetryableFetchError" || !error.status || error.status >= 500) && error.name !== "AuthSessionMissingError") {
      console.error(error);
      throw new Error(LOAD_FAILED);
    }
    return null;
  }
  const userId = data.user.id;
  const [profile, categories] = await (early && sessionUser === userId ? early : loadProfile(userId));
  return { userId, hasPassword: hasPassword(data.user), profile: rows(profile), categories: rows(categories) };
}

export type TaskData = { rows: Record<string, TaskRowWithSteps>; occs: OccurrenceRow[] };

/** All task rows (with steps) and the occurrences overlapping [from, to). */
export async function loadTasks(userId: string, from: Date, to: Date): Promise<TaskData> {
  const supabase = browserClient();
  const [tasks, occs] = await Promise.all([
    allRows<TaskRowWithSteps>((a, b) => supabase.from("tasks").select("*, task_steps(*)").order("id").range(a, b)),
    allRows<OccurrenceRow>((a, b) =>
      supabase
        .rpc("expand_tasks", { owner: userId, from_ts: from.toISOString(), to_ts: to.toISOString() })
        .order("start_at")
        .order("task_id")
        .order("occurrence_date")
        .range(a, b),
    ),
  ]);
  return { rows: Object.fromEntries(tasks.map((r) => [r.id, r])), occs };
}

/** Your streak, by the same calculation your partners see (the database's streak_of). */
export async function loadStreak(): Promise<Streak> {
  const [row] = rows(await browserClient().rpc("my_streak"), PROFILE_FAILED);
  return row ?? { current: 0, best: 0 };
}

/** Seconds focused per task occurrence since `from` (breaks don't count). */
export async function loadFocusTotals(from: Date): Promise<FocusTotals> {
  const list = await allRows(
    (a, b) =>
      browserClient()
        .from("focus_sessions")
        .select("task_id, occurrence_date, focused_seconds")
        .eq("kind", "focus")
        .gte("started_at", from.toISOString())
        .order("id")
        .range(a, b),
    PROFILE_FAILED,
  );
  const out: FocusTotals = {};
  for (const s of list) {
    if (!s.task_id || !s.occurrence_date) continue;
    const key = occurrenceKey(s.task_id, s.occurrence_date);
    out[key] = (out[key] ?? 0) + s.focused_seconds;
  }
  return out;
}

/** Runs the steps of a task action (task-plans.ts) one after another. */
export async function runWrites(writes: Write[]): Promise<void> {
  const supabase = browserClient();
  for (const w of writes) {
    switch (w.op) {
      case "insertTask":
        check(await supabase.from("tasks").insert(w.row));
        break;
      case "updateTask":
        check(await supabase.from("tasks").update(w.values).eq("id", w.id));
        break;
      case "deleteTask":
        check(await supabase.from("tasks").delete().eq("id", w.id));
        break;
      case "upsertException":
        check(await supabase.from("task_exceptions").upsert(w.row, { onConflict: "task_id,occurrence_date" }));
        break;
      case "deleteExceptionsFrom":
        check(await supabase.from("task_exceptions").delete().eq("task_id", w.taskId).gte("occurrence_date", w.from));
        break;
      case "copySteps": {
        const steps = rows(await supabase.from("task_steps").select("label, done, position").eq("task_id", w.from), SAVE_FAILED);
        if (steps.length) check(await supabase.from("task_steps").insert(steps.map((s) => ({ ...s, task_id: w.to }))));
        break;
      }
    }
  }
}

export async function addStep(step: { id: string; taskId: string; label: string; position: number }): Promise<void> {
  check(
    await browserClient()
      .from("task_steps")
      .insert({ id: step.id, task_id: step.taskId, label: step.label, position: step.position }),
  );
}

export async function setStepDone(id: string, done: boolean): Promise<void> {
  check(await browserClient().from("task_steps").update({ done }).eq("id", id));
}

export async function setCategoryColor(id: string, color: string): Promise<void> {
  check(await browserClient().from("categories").update({ color }).eq("id", id));
}

export async function addCategory(c: { id: string; userId: string; name: string; color: string; position: number }): Promise<void> {
  check(
    await browserClient()
      .from("categories")
      .insert({ id: c.id, user_id: c.userId, name: c.name, color: c.color, position: c.position }),
  );
}

/**
 * Saves one focus or break session (lib/utils/focus-session.ts). The whole row is sent every time
 * (insert, or update when the id is already there), so saving the same row twice does no harm.
 */
export async function saveFocusSession(
  s: SessionRow & { userId: string; taskId: string; occurrenceDate: string },
): Promise<void> {
  check(
    await browserClient().from("focus_sessions").upsert({
      id: s.id,
      user_id: s.userId,
      task_id: s.taskId,
      occurrence_date: s.occurrenceDate,
      kind: s.kind,
      started_at: s.startedAt,
      paused_at: s.pausedAt,
      ended_at: s.endedAt,
      planned_seconds: s.plannedSeconds,
      focused_seconds: s.focusedSeconds,
    }),
    FOCUS_SAVE_FAILED,
  );
}

export async function saveProfile(userId: string, patch: TableUpdate<"profiles">): Promise<void> {
  if (Object.keys(patch).length === 0) return;
  check(await browserClient().from("profiles").update(patch).eq("id", userId));
}
