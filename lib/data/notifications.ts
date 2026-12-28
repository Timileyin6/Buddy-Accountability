/**
 * Turns notification rows from the database into what the Notifications screen shows.
 * The sentence itself is written by the database (payload.text, see the Phase 11 migration),
 * so the app and push messages always say the same thing. Pure functions, no Supabase here.
 */
import { differenceInCalendarDays, format, isSameDay } from "date-fns";
import type { AppNotification, NotificationKind } from "./types";

export type NotificationRow = {
  id: string;
  type: string;
  payload: unknown;
  read_at: string | null;
  snoozed_until: string | null;
  acted_at: string | null;
  created_at: string;
};

type Payload = Partial<{
  text: string;
  task_id: string;
  title: string;
  color: string | null;
  from_name: string;
  from_color: string;
  partner_name: string;
  partner_color: string;
  days: number;
  count: number;
}>;

const STREAK_COLOR = "#E0A100";

const initial = (s: string | undefined) => (s?.trim()[0] ?? "?").toUpperCase();

/** "4:50 PM" today, "Yesterday", "Sun" this past week, otherwise "Dec 14". */
export function whenLabel(at: Date, now: Date): string {
  if (isSameDay(at, now)) return format(at, "h:mm a");
  const days = differenceInCalendarDays(now, at);
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return format(at, "EEE");
  return format(at, "MMM d");
}

/** The round icon: a letter (or number, or "AI") and its colour (null = grey chip). */
function icon(kind: NotificationKind, p: Payload): { mark: string; color: string | null } {
  switch (kind) {
    case "reminder":
      return { mark: initial(p.title), color: p.color ?? null };
    case "cheer":
    case "nudge":
      return { mark: initial(p.from_name), color: p.from_color ?? null };
    case "partner_joined":
      return { mark: initial(p.partner_name), color: p.partner_color ?? null };
    case "streak":
      return { mark: String(p.days ?? ""), color: STREAK_COLOR };
    case "morning_summary":
      return { mark: String(p.count ?? ""), color: null };
    default:
      return { mark: "AI", color: null };
  }
}

/** The two inline buttons, until one of them has been used. */
function actions(kind: NotificationKind, row: NotificationRow): [string, string] | undefined {
  if (row.acted_at) return undefined;
  if (kind === "reminder") return ["Start", "Snooze 15 min"];
  if (kind === "ai_tip") return ["Plan it", "Not now"];
  return undefined;
}

/** Newest first; snoozed reminders stay hidden until they come back. */
export function toAppNotifications(rows: NotificationRow[], now: Date): AppNotification[] {
  return rows
    .filter((r) => !r.snoozed_until || new Date(r.snoozed_until) <= now)
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => {
      const kind = r.type as NotificationKind;
      const p = (r.payload ?? {}) as Payload;
      const at = new Date(r.created_at);
      return {
        id: r.id,
        kind,
        ...icon(kind, p),
        text: p.text ?? "",
        when: whenLabel(at, now),
        group: isSameDay(at, now) ? "Today" : "Earlier",
        unread: r.read_at === null,
        actions: actions(kind, r),
        taskId: p.task_id ?? undefined,
        href: kind === "weekly_summary" ? "/profile" : undefined,
      } satisfies AppNotification;
    });
}
