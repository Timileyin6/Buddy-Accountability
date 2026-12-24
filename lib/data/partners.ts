/**
 * Partner data as the screens see it, built from what the get_partner_* functions return.
 * Pure functions (no database), so they can be tested. The privacy rules themselves live in
 * the database: a "busy" partner's rows already arrive as "Busy" with no names or done status,
 * and private tasks never arrive at all. Nothing here can see more than that.
 */
import { addDays, format, isSameDay, parseISO } from "date-fns";
import type { PartnerTaskRow } from "./db";
import { timeLabel } from "./format";
import { NO_CATEGORY } from "./rows";
import type { ActivityItem, InviteInfo, Partner, PartnerDay, PartnerTask, ShareLevel } from "./types";

/** The grey used for "Busy" blocks (DESIGN_SPEC → Extra colours). */
export const BUSY_COLOR = "#B8B8BE";

export type PartnerListRow = {
  partner_id: string;
  name: string;
  avatar_color: string;
  since: string;
  streak: number;
  today: string;
  their_level: string;
  my_level: string;
  cheered_today: boolean;
  nudged_today: boolean;
  goal_title: string | null;
  goal_target: number | null;
  goal_mine: number;
  goal_theirs: number;
};

export type ActivityRow = {
  kind: string;
  partner_id: string;
  partner_name: string;
  partner_color: string;
  task_title: string | null;
  at: string;
};

const level = (s: string): ShareLevel => (s === "full" ? "full" : "busy");

/** "Tolu A." → "Tolu" */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** "3 PM", or "3:30 PM" when it isn't on the hour (as the designs write "Free until 3 PM"). */
export function shortTime(d: Date): string {
  return format(d, d.getMinutes() === 0 ? "h a" : "h:mm a");
}

/** One row from get_partner_week as a task card. */
export function toPartnerTask(r: PartnerTaskRow, i: number): PartnerTask {
  const busy = r.title === "Busy" && r.task_id === null && r.status === null;
  const start = new Date(r.start_at);
  return {
    key: `${r.task_id ?? "busy"}_${r.occurrence_date}_${i}`,
    taskId: r.task_id,
    start,
    end: new Date(r.end_at),
    time: timeLabel(start),
    title: r.title,
    color: busy ? BUSY_COLOR : (r.color ?? NO_CATEGORY.color),
    done: r.status === null ? null : r.status === "done",
  };
}

/** The 7 days from `today` (the partner's date), each with its tasks in time order. */
export function buildWeek(today: string, rows: PartnerTaskRow[]): PartnerDay[] {
  const first = parseISO(today);
  const tasks = rows.map(toPartnerTask);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(first, i);
    const date = format(d, "yyyy-MM-dd");
    return {
      date,
      dow: format(d, "EEE"),
      day: d.getDate(),
      month: format(d, "MMM"),
      tasks: tasks
        .filter((_, j) => rows[j].occurrence_date === date)
        .sort((a, b) => a.start.getTime() - b.start.getTime()),
    };
  });
}

/** A partner from their get_partner_list row and their week. */
export function buildPartner(row: PartnerListRow, weekRows: PartnerTaskRow[]): Partner {
  return {
    id: row.partner_id,
    name: row.name,
    color: row.avatar_color,
    streak: row.streak,
    shareLevel: level(row.their_level),
    myShareLevel: level(row.my_level),
    week: buildWeek(row.today, weekRows),
    since: format(new Date(row.since), "MMM"),
    goal:
      row.goal_title && row.goal_target
        ? { title: row.goal_title, target: row.goal_target, you: row.goal_mine, them: row.goal_theirs }
        : null,
    sent: { cheer: row.cheered_today, nudge: row.nudged_today },
  };
}

/**
 * How a day is going. `done` is null when they share busy/free only (done status is hidden),
 * and the screens then show "4 busy blocks" instead of "2 of 4 done".
 */
export function dayProgress(day: PartnerDay | undefined): { total: number; done: number | null } {
  const tasks = day?.tasks ?? [];
  if (tasks.some((t) => t.done === null)) return { total: tasks.length, done: null };
  return { total: tasks.length, done: tasks.filter((t) => t.done).length };
}

/** Today's tasks and progress. */
export function partnerToday(p: Partner) {
  const day = p.week[0];
  return { tasks: day?.tasks ?? [], ...dayProgress(day) };
}

/** "2 of 4 done", or "4 busy blocks" for a busy-only partner. */
export function progressText(pr: { total: number; done: number | null }, style: "done" | "short" = "done"): string {
  if (pr.done === null) return `${pr.total} busy ${pr.total === 1 ? "block" : "blocks"}`;
  return style === "done" ? `${pr.done} of ${pr.total} done` : `${pr.done} of ${pr.total}`;
}

/**
 * The line under a partner's name: "In: Thesis writing" (or "Busy until 3 PM" when they share
 * busy/free only), "Free until 3 PM", or "No task right now".
 */
export function partnerStatus(p: Partner, now: Date): string {
  const today = p.week.flatMap((d) => d.tasks).filter((t) => isSameDay(t.start, now) || (t.start <= now && t.end > now));
  const current = today.find((t) => t.start <= now && t.end > now);
  if (current) return p.shareLevel === "full" ? `In: ${current.title}` : `Busy until ${shortTime(current.end)}`;
  const next = today.find((t) => t.start > now && isSameDay(t.start, now));
  if (next) return `Free until ${shortTime(next.start)}`;
  return "No task right now";
}

/**
 * The task a cheer or nudge is about, when you can see task names: a cheer is for the latest
 * task they finished today, a nudge for the one they are in or the next not done.
 * (The database checks this again and drops it if you may not see it.)
 */
export function reactionTask(p: Partner, kind: "cheer" | "nudge", now: Date): string | null {
  if (p.shareLevel !== "full") return null;
  const today = p.week[0]?.tasks ?? [];
  if (kind === "cheer") return today.filter((t) => t.done).at(-1)?.taskId ?? null;
  return today.find((t) => t.done === false && t.end > now)?.taskId ?? null;
}

/** "2:05 PM" today, "Yesterday", or "Dec 21". */
export function activityWhen(at: Date, now: Date): string {
  if (isSameDay(at, now)) return timeLabel(at);
  if (isSameDay(at, addDays(now, -1))) return "Yesterday";
  return format(at, "MMM d");
}

/** The Recent activity lines, as the design writes them ("Tolu finished Lab meeting · 2:05 PM"). */
export function buildActivity(rows: ActivityRow[], now: Date): ActivityItem[] {
  return rows.map((r, i) => {
    const who = firstName(r.partner_name);
    let text: string;
    if (r.kind === "cheer") text = `${who} cheered you on`;
    else if (r.kind === "nudge") text = r.task_title ? `${who} nudged you about ${r.task_title}` : `${who} nudged you`;
    else if (r.kind === "joined") text = `You and ${who} are now partners`;
    else text = `${who} finished ${r.task_title ?? "a task"}`;
    return { key: `${r.kind}_${r.partner_id}_${r.at}_${i}`, text, when: activityWhen(new Date(r.at), now) };
  });
}

/** get_invite's row as what /join/<code> shows. */
export function toInviteInfo(
  row: { state: string; inviter_id: string | null; inviter_name: string | null; inviter_color: string | null } | undefined,
): InviteInfo {
  const states = ["ok", "expired", "used", "own", "partners"] as const;
  const state = states.find((s) => s === row?.state);
  if (!row || !state || !row.inviter_id) return { state: "missing" };
  return { state, inviterId: row.inviter_id, inviterName: row.inviter_name ?? "", inviterColor: row.inviter_color ?? "#4F7CFF" };
}

/** The database's error codes as friendly messages. */
const FRIENDLY: Record<string, string> = {
  invite_missing: "This invite link doesn't work. Ask your friend to send it again.",
  invite_expired: "This invite has expired. Ask your friend for a new link.",
  invite_used: "This invite was already used. Ask your friend for a new link.",
  invite_own: "This is your own invite link. Send it to a friend instead.",
  already_partners: "You're already partners.",
  already_sent: "You've already sent that today.",
  not_partners: "You're no longer partners.",
};

export function friendlyPartnerError(message: string | undefined, fallback: string): string {
  const code = Object.keys(FRIENDLY).find((k) => message?.includes(k));
  return code ? FRIENDLY[code] : fallback;
}
