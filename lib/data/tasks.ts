/**
 * Tasks, steps, categories and settings in the database (browser only). RLS makes every query
 * the signed-in user's own rows. Task dates come ONLY from expand_tasks (DESIGN_SPEC → Repeating tasks).
 * Each function throws an Error with a friendly message when something fails.
 */
import type { OccurrenceRow, TableUpdate } from "./db";
import type { CategoryRow, ProfileRow, TaskRowWithSteps } from "./rows";
import { browserClient } from "./supabase/browser";
import type { Write } from "./task-plans";
import type { SessionRow } from "@/lib/utils/focus-session";

const SAVE_FAILED = "Couldn't save that. Check your connection and try again.";
const FOCUS_SAVE_FAILED = "Couldn't save your focus time. Check your connection; the timer keeps going.";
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

export type Account = { userId: string; profile: ProfileRow; categories: CategoryRow[] };

/** The signed-in user's profile and categories, or null when nobody is signed in. */
export async function loadAccount(): Promise<Account | null> {
  const supabase = browserClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const userId = data.user.id;
  const [profile, categories] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("categories").select("*").order("position").order("created_at"),
  ]);
  return { userId, profile: rows(profile), categories: rows(categories) };
}

export type TaskData = { rows: Record<string, TaskRowWithSteps>; occs: OccurrenceRow[] };

/** All task rows (with steps) and the occurrences overlapping [from, to). */
export async function loadTasks(userId: string, from: Date, to: Date): Promise<TaskData> {
  const supabase = browserClient();
  const [tasks, occs] = await Promise.all([
    supabase.from("tasks").select("*, task_steps(*)"),
    supabase.rpc("expand_tasks", { owner: userId, from_ts: from.toISOString(), to_ts: to.toISOString() }),
  ]);
  const list: TaskRowWithSteps[] = rows(tasks);
  return { rows: Object.fromEntries(list.map((r) => [r.id, r])), occs: rows(occs) };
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
