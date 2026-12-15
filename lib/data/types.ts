/**
 * The shapes the screens work with. Phase 5 replaces the sample data behind them with
 * Supabase, so screens should only ever use these types and the functions in lib/data/.
 */

export type Category = { id: string; name: string; color: string };

export type Repeat = "none" | "daily" | "weekdays" | "weekly" | "monthly";
export type ShareLevel = "full" | "busy";

export type Step = { id: string; label: string; done: boolean };

/** One task occurrence. Times are JavaScript Dates in the user's timezone. */
export type Task = {
  id: string;
  title: string;
  categoryId: string;
  start: Date;
  end: Date;
  done: boolean;
  repeat: Repeat;
  /** Minutes before start, or null for no reminder */
  reminderMinutes: number | null;
  isPrivate: boolean;
  steps: Step[];
  notes: string;
};

/** A task joined with its category, which is what most screens show. */
export type TaskView = Task & { category: Category };

export type PartnerTask = { time: string; title: string; color: string; done: boolean };

export type PartnerDay = { dow: string; date: number; tasks: PartnerTask[] };

export type Partner = {
  id: string;
  name: string;
  color: string;
  streak: number;
  /** "In: Thesis writing", "Free until 3 PM" */
  status: string;
  shareLevel: ShareLevel;
  /** Mon 14 … Sun 20 December; index 0 is today */
  week: PartnerDay[];
  /** "Oct": shown as "partners since Oct" */
  since: string;
  goal: { title: string; you: number; them: number; target: number; color: string };
  /** Share of each day done, as on desktop Friends (0–100) */
  weekProgress: number[];
};

export type NotificationKind = "reminder" | "ai_tip" | "cheer" | "nudge" | "partner_joined" | "streak" | "weekly_summary";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  /** Letter or "AI" shown in the round icon */
  mark: string;
  /** Icon background; null = grey chip */
  color: string | null;
  text: string;
  when: string;
  group: "Today" | "Earlier";
  unread: boolean;
  actions?: [string, string];
  /** Task the notification is about (opens it) */
  taskId?: string;
};

export type ChatMessage =
  | { id: string; from: "user"; text: string }
  | {
      id: string;
      from: "assistant";
      text: string;
      proposal?: { items: { when: string; title: string; color: string }[]; status: "pending" | "kept" | "undone" };
    };

export type Settings = {
  name: string;
  email: string;
  location: string;
  /** "Oct 2026" (desktop Profile); from profiles.created_at later */
  memberSince: string;
  weekStart: "mon" | "sun";
  defaultTaskMinutes: number;
  workStart: string;
  workEnd: string;
  autoBuffer: boolean;
  shareLevel: ShareLevel;
  aiLearning: boolean;
  reminders: boolean;
  reminderMinutes: number;
  morningSummary: boolean;
  friendActivity: boolean;
  weeklySummary: boolean;
  streakAlerts: boolean;
};

export type CategoryStat = { categoryId: string; hours: number };

export type Stats = {
  tasksDone: number;
  tasksDoneTrend: string;
  hours: number;
  hoursTrend: string;
  completion: number;
  completionTrend: string;
  streak: number;
  bestStreak: number;
  byCategory: CategoryStat[];
  /** Mon → Sun, hours planned and done */
  planned: number[];
  done: number[];
};

export type Suggestion = {
  id: string;
  color: string;
  title: string;
  body: string;
  desktopTitle: string;
  desktopBody: string;
  cta: string;
};
