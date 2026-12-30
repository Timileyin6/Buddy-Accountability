/**
 * The shapes the screens work with. Screens only ever use these types and the hooks and
 * functions in lib/data/; the database rows are turned into them in lib/data/rows.ts.
 */

export type Category = { id: string; name: string; color: string };

export type Repeat = "none" | "daily" | "weekdays" | "weekly" | "monthly";
export type ShareLevel = "full" | "busy";

/**
 * How a task repeats. `interval`: every N days/weeks/months. `days`: 1 = Mon … 7 = Sun (weekly).
 * `until`: the last date (yyyy-MM-dd) or null for no end.
 */
export type RepeatRule = { freq: Repeat; interval: number; days: number[]; until: string | null };

export type Step = { id: string; label: string; done: boolean };

/**
 * One task occurrence: a one-off task, or one day of a repeating task (from expand_tasks).
 * Times are JavaScript Dates, shown in the device's timezone (the profile's timezone is kept the same).
 */
export type Task = {
  /** The occurrence key, `<task id>_<yyyy-MM-dd>`: unique per day, and used in /tasks/<id> addresses. */
  id: string;
  /** The task row (the series, for a repeating task). */
  taskId: string;
  /** The day it was planned for (yyyy-MM-dd, owner's timezone), even if moved. */
  occurrenceDate: string;
  title: string;
  categoryId: string;
  start: Date;
  end: Date;
  done: boolean;
  repeat: Repeat;
  rule: RepeatRule;
  /** Start and end of the first occurrence (the task row's own times). */
  seriesStart: Date;
  seriesEnd: Date;
  /** Minutes before start, or null for no reminder */
  reminderMinutes: number | null;
  isPrivate: boolean;
  steps: Step[];
  notes: string;
};

/** Which days of a repeating task an edit or delete applies to. */
export type EditScope = "one" | "future" | "all";

/** What the Add task / Edit sheet saves. */
export type TaskEdit = {
  title: string;
  categoryId: string;
  start: Date;
  end: Date;
  notes: string;
  /** Friends never see it, whatever their share level */
  isPrivate: boolean;
  rule: RepeatRule;
};

/** A task joined with its category, which is what most screens show. */
export type TaskView = Task & { category: Category };

/**
 * One of a partner's tasks, as get_partner_* returned it. When they share "busy" only, the
 * title is "Busy", the colour is the Busy grey, and `done` and `taskId` are null (hidden).
 */
export type PartnerTask = {
  key: string;
  taskId: string | null;
  start: Date;
  end: Date;
  /** "9:00 AM", in your timezone */
  time: string;
  title: string;
  color: string;
  done: boolean | null;
};

export type PartnerDay = {
  /** yyyy-MM-dd in the partner's timezone */
  date: string;
  /** "Mon" */
  dow: string;
  /** Day of the month */
  day: number;
  /** "Dec" */
  month: string;
  tasks: PartnerTask[];
};

export type SharedGoalView = {
  title: string;
  target: number;
  /** Your count and theirs, each for your own current week */
  you: number;
  them: number;
};

export type Partner = {
  id: string;
  name: string;
  color: string;
  streak: number;
  /** What they let you see */
  shareLevel: ShareLevel;
  /** What you let them see */
  myShareLevel: ShareLevel;
  /** 7 days from their today; index 0 is today */
  week: PartnerDay[];
  /** "Oct": shown as "partners since Oct" */
  since: string;
  goal: SharedGoalView | null;
  /** Sent today (one of each per day) */
  sent: { cheer: boolean; nudge: boolean };
};

/** A line of the Recent activity feed. */
export type ActivityItem = { key: string; text: string; when: string };

/** What /join/<code> shows. */
export type InviteInfo =
  | { state: "ok" | "expired" | "used" | "own" | "partners"; inviterId: string; inviterName: string; inviterColor: string }
  | { state: "missing" };

export type NotificationKind =
  | "reminder"
  | "ai_tip"
  | "cheer"
  | "nudge"
  | "partner_joined"
  | "streak"
  | "weekly_summary"
  | "morning_summary";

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
  /** Where tapping it goes (weekly summary → Profile) */
  href?: string;
};

export type ChatMessage =
  | { id: string; from: "user"; text: string }
  | {
      id: string;
      from: "assistant";
      text: string;
      proposal?: { id: string; items: { when: string; title: string; color: string }[]; status: "pending" | "kept" | "undone" };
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

export type StatsRange = "week" | "month" | "year";

/** The line under a number on desktop: "+6 on last week" */
export type Trend = { text: string; tone: "up" | "down" | "neutral" };

/** Profile's numbers for one week, month or year (lib/data/stats.ts). */
export type Stats = {
  tasksDone: number;
  tasksDoneTrend: Trend | null;
  hours: number;
  hoursTrend: Trend | null;
  /** Percent, or null when nothing was due yet */
  completion: number | null;
  completionTrend: Trend | null;
  /** Biggest first; `ofLargest` is 0 to 1 */
  byCategory: { category: Category; hours: number; percent: number; ofLargest: number }[];
  /** One column per day (week), week (month) or month (year), in hours */
  chart: { label: string; name: string; planned: number; done: number; current: boolean }[];
};

export type Streak = { current: number; best: number };

/** What a suggestion's button does. "move" and "longer" propose a plan; "buffer" is a setting. */
export type SuggestionAction =
  | { type: "move"; categoryId: string; window: { from: number; to: number } }
  | { type: "move"; title: string; window: "morning" | "afternoon" }
  | { type: "longer"; categoryId: string; minutes: number }
  | { type: "buffer" };

export type Suggestion = {
  id: string;
  color: string;
  title: string;
  desktopTitle: string;
  body: string;
  cta: string;
  action: SuggestionAction;
};
