/**
 * Turns database rows into the shapes the screens use (types.ts), and back.
 * Pure functions only (no Supabase calls), so they can be tested.
 */
import { format } from "date-fns";
import type { OccurrenceRow, TableRow, TableUpdate } from "./db";
import type { Category, Repeat, RepeatRule, Settings, Task, TaskView } from "./types";

export type ProfileRow = TableRow<"profiles">;
export type CategoryRow = TableRow<"categories">;
export type StepRow = TableRow<"task_steps">;
export type TaskRowWithSteps = TableRow<"tasks"> & { task_steps: StepRow[] };

/** Shown for a task whose category was deleted (the database then leaves it uncategorised). */
export const NO_CATEGORY: Category = { id: "", name: "No category", color: "#5F6368" };

/* ---------- Occurrence keys ---------- */

/** `<task id>_<yyyy-MM-dd>`: one day of a task. Used as Task.id and in /tasks/<id>. */
export function occurrenceKey(taskId: string, date: string): string {
  return `${taskId}_${date}`;
}

/** Splits an occurrence key. A plain task id (no date) gives `date: null`. */
export function parseOccurrenceKey(key: string): { taskId: string; date: string | null } {
  const m = key.match(/^(.+)_(\d{4}-\d{2}-\d{2})$/);
  return m ? { taskId: m[1], date: m[2] } : { taskId: key, date: null };
}

/* ---------- Tasks ---------- */

export function ruleOf(row: Pick<TaskRowWithSteps, "repeat_freq" | "repeat_interval" | "repeat_days" | "repeat_until">): RepeatRule {
  return {
    freq: row.repeat_freq as Repeat,
    interval: row.repeat_interval,
    days: row.repeat_days ?? [],
    until: row.repeat_until,
  };
}

/** One occurrence from expand_tasks plus its task row. */
export function toTask(occ: OccurrenceRow, row: TaskRowWithSteps): Task {
  const rule = ruleOf(row);
  return {
    id: occurrenceKey(row.id, occ.occurrence_date),
    taskId: row.id,
    occurrenceDate: occ.occurrence_date,
    title: row.title,
    categoryId: row.category_id ?? "",
    start: new Date(occ.start_at),
    end: new Date(occ.end_at),
    done: occ.status === "done",
    repeat: rule.freq,
    rule,
    seriesStart: new Date(row.start_at),
    seriesEnd: new Date(row.end_at),
    reminderMinutes: row.reminder_minutes,
    isPrivate: row.is_private,
    steps: [...row.task_steps]
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ id: s.id, label: s.label, done: s.done })),
    notes: row.notes,
  };
}

/** Every occurrence joined with its task and category, in time order. */
export function toTaskViews(occs: OccurrenceRow[], rows: Record<string, TaskRowWithSteps>, categories: Category[]): TaskView[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return occs
    .flatMap((o) => {
      const row = rows[o.task_id];
      if (!row) return [];
      const task = toTask(o, row);
      return [{ ...task, category: byId.get(task.categoryId) ?? NO_CATEGORY }];
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** How many tasks (task rows, so a repeating task counts once) each category has. */
export function countByCategory(rows: Record<string, Pick<TaskRowWithSteps, "category_id">>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of Object.values(rows)) if (r.category_id) out[r.category_id] = (out[r.category_id] ?? 0) + 1;
  return out;
}

/* ---------- Settings (profiles row) ---------- */

/** "08:00:00" → "8 AM", "17:30:00" → "5:30 PM" */
export function hourLabel(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h < 12 ? "AM" : "PM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m ? `${h12}:${String(m).padStart(2, "0")} ${suffix}` : `${h12} ${suffix}`;
}

/** "8 AM" → "08:00", "5:30 PM" → "17:30" (the opposite of hourLabel). Null if it can't be read. */
export function timeOfLabel(label: string): string | null {
  const m = label.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/i);
  if (!m || +m[1] < 1 || +m[1] > 12 || +(m[2] ?? 0) > 59) return null;
  const h = (+m[1] % 12) + (m[3].toLowerCase() === "pm" ? 12 : 0);
  return `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
}

/** What the screens use before the profile has loaded. */
export const DEFAULT_SETTINGS: Settings = {
  name: "",
  email: "",
  location: "",
  memberSince: "",
  weekStart: "mon",
  defaultTaskMinutes: 60,
  workStart: "8 AM",
  workEnd: "8 PM",
  autoBuffer: false,
  shareLevel: "full",
  aiLearning: true,
  reminders: true,
  reminderMinutes: 10,
  morningSummary: true,
  friendActivity: true,
  weeklySummary: true,
  streakAlerts: true,
};

export function settingsFromProfile(p: ProfileRow): Settings {
  return {
    name: p.name,
    email: p.email ?? "",
    location: p.location ?? "",
    memberSince: format(new Date(p.created_at), "MMM yyyy"),
    weekStart: p.week_start === "sun" ? "sun" : "mon",
    defaultTaskMinutes: p.default_task_minutes,
    workStart: hourLabel(p.work_start),
    workEnd: hourLabel(p.work_end),
    autoBuffer: p.auto_buffer,
    shareLevel: p.share_level === "busy" ? "busy" : "full",
    aiLearning: p.ai_learning,
    reminders: p.notify_reminders,
    reminderMinutes: p.default_reminder_minutes,
    morningSummary: p.notify_morning_summary,
    friendActivity: p.notify_friend_activity,
    weeklySummary: p.notify_weekly_summary,
    streakAlerts: p.notify_streak_alerts,
  };
}

/**
 * The profile columns to save for a settings change. The email is left out: it is changed through
 * Supabase Auth (lib/data/account.ts) and the database copies it to the profile.
 */
export function profilePatch(patch: Partial<Settings>): TableUpdate<"profiles"> {
  const out: TableUpdate<"profiles"> = {};
  if (patch.name !== undefined) out.name = patch.name;
  if (patch.workStart !== undefined) out.work_start = timeOfLabel(patch.workStart) ?? undefined;
  if (patch.workEnd !== undefined) out.work_end = timeOfLabel(patch.workEnd) ?? undefined;
  if (patch.weekStart !== undefined) out.week_start = patch.weekStart;
  if (patch.defaultTaskMinutes !== undefined) out.default_task_minutes = patch.defaultTaskMinutes;
  if (patch.autoBuffer !== undefined) out.auto_buffer = patch.autoBuffer;
  if (patch.shareLevel !== undefined) out.share_level = patch.shareLevel;
  if (patch.aiLearning !== undefined) out.ai_learning = patch.aiLearning;
  if (patch.reminders !== undefined) out.notify_reminders = patch.reminders;
  if (patch.reminderMinutes !== undefined) out.default_reminder_minutes = patch.reminderMinutes;
  if (patch.morningSummary !== undefined) out.notify_morning_summary = patch.morningSummary;
  if (patch.friendActivity !== undefined) out.notify_friend_activity = patch.friendActivity;
  if (patch.weeklySummary !== undefined) out.notify_weekly_summary = patch.weeklySummary;
  if (patch.streakAlerts !== undefined) out.notify_streak_alerts = patch.streakAlerts;
  return out;
}

/* ---------- Occurrences ---------- */

/** Occurrences from several loads joined, one per task and day (a later load wins). */
export function mergeOccs(...lists: OccurrenceRow[][]): OccurrenceRow[] {
  const byKey = new Map<string, OccurrenceRow>();
  for (const list of lists) for (const o of list) byKey.set(occurrenceKey(o.task_id, o.occurrence_date), o);
  return [...byKey.values()];
}

/* ---------- Timezone ---------- */

/** The device's timezone name, e.g. "Africa/Lagos" ("" if the browser doesn't say). */
export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    return "";
  }
}

/**
 * Times show in the device's timezone, and the profile's timezone (which the database uses to
 * work out repeating tasks and reminders) follows it (owner's decision, Phase 8). Returns the
 * timezone to save, or null when it is already right or the device doesn't say.
 */
export function timezoneToSave(profileTimezone: string, device: string): string | null {
  return device && device !== profileTimezone ? device : null;
}
