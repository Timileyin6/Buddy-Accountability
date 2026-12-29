/**
 * "Download my data": puts the user's rows into one readable file. Pure, so it can be tested.
 * Left out: anything that says who a partner is or what they do (their ids, names, tasks and
 * counts), and technical keys (push addresses, user ids).
 */
import { format } from "date-fns";
import type { Database, TableRow } from "./db";

type Some<T extends keyof Database["public"]["Tables"], K extends keyof TableRow<T>> = Pick<TableRow<T>, K>;

export type ExportRows = {
  profile: TableRow<"profiles">;
  categories: TableRow<"categories">[];
  tasks: (TableRow<"tasks"> & { task_steps: TableRow<"task_steps">[]; task_exceptions: TableRow<"task_exceptions">[] })[];
  focus: TableRow<"focus_sessions">[];
  partnerships: Some<"partnerships", "id" | "created_at">[];
  partnerSettings: Some<"partnership_settings", "partnership_id" | "share_level">[];
  goals: TableRow<"shared_goals">[];
  progress: Some<"goal_progress", "goal_id" | "week_start" | "count">[];
  reactions: TableRow<"reactions">[];
  invites: Some<"invites", "code" | "created_at" | "expires_at" | "accepted_at">[];
  notifications: TableRow<"notifications">[];
  messages: Some<"ai_messages", "id" | "role" | "content" | "created_at">[];
  proposals: Some<"ai_proposals", "message_id" | "changes" | "status" | "created_at" | "decided_at">[];
};

/** Notifications whose sentence names a friend. */
const ABOUT_FRIENDS = ["cheer", "nudge", "partner_joined"];

function without<T extends object, K extends keyof T>(row: T, ...keys: K[]): Omit<T, K> {
  const out = { ...row };
  for (const k of keys) delete out[k];
  return out;
}

export function buildExport(r: ExportRows, userId: string, now: Date) {
  return {
    app: "Buddy",
    exported_at: now.toISOString(),
    about: "Times are in UTC. Details about your partners are left out.",
    profile: without(r.profile, "id"),
    categories: r.categories.map((c) => without(c, "user_id")),
    tasks: r.tasks.map((t) => ({
      ...without(t, "user_id", "task_steps", "task_exceptions"),
      steps: t.task_steps.toSorted((a, b) => a.position - b.position).map((s) => without(s, "id", "task_id")),
      changed_days: t.task_exceptions.map((e) => without(e, "task_id")),
    })),
    focus_sessions: r.focus.map((f) => without(f, "user_id")),
    partners: r.partnerships.map((p) => ({
      since: p.created_at,
      they_can_see: r.partnerSettings.find((s) => s.partnership_id === p.id)?.share_level ?? null,
    })),
    shared_goals: r.goals.map((g) => ({
      title: g.title,
      target_count: g.target_count,
      created_at: g.created_at,
      your_counts: r.progress.filter((p) => p.goal_id === g.id).map((p) => without(p, "goal_id")),
    })),
    cheers_and_nudges: r.reactions.map((x) => ({
      kind: x.kind,
      direction: x.from_user === userId ? "sent" : "received",
      created_at: x.created_at,
    })),
    invites: r.invites,
    notifications: r.notifications.map((n) => ({
      type: n.type,
      text: ABOUT_FRIENDS.includes(n.type) ? null : ((n.payload as { text?: string } | null)?.text ?? null),
      created_at: n.created_at,
      read_at: n.read_at,
    })),
    assistant_chat: r.messages.map((m) => ({
      ...without(m, "id"),
      plans: r.proposals.filter((p) => p.message_id === m.id).map((p) => without(p, "message_id")),
    })),
  };
}

/** "buddy-data-2026-12-29.json" */
export const exportFileName = (now: Date) => `buddy-data-${format(now, "yyyy-MM-dd")}.json`;
