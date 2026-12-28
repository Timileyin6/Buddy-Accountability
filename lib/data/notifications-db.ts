/**
 * Notifications in the database (browser only). RLS limits every query to the signed-in user's
 * own rows; the app may only change read_at, snoozed_until and acted_at. New notifications are
 * made by the database (scheduled job, cheers, nudges, new partners), never by the app.
 * Each function throws an Error with a friendly message when something fails.
 */
import type { NotificationRow } from "./notifications";
import { browserClient } from "./supabase/browser";

const SAVE_FAILED = "Couldn't save that. Check your connection and try again.";
const COLUMNS = "id, type, payload, read_at, snoozed_until, acted_at, created_at";

export const SNOOZE_MINUTES = 15;

function check(res: { error: unknown }, message = SAVE_FAILED): void {
  if (res.error) {
    console.error(res.error);
    throw new Error(message);
  }
}

/** The last 30 days, newest first (at most 100). */
export async function loadNotifications(): Promise<NotificationRow[]> {
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const res = await browserClient()
    .from("notifications")
    .select(COLUMNS)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(100);
  check(res, "Couldn't load your notifications. Check your connection and reload the page.");
  return (res.data ?? []) as NotificationRow[];
}

export async function markAllRead(at: Date): Promise<void> {
  check(await browserClient().from("notifications").update({ read_at: at.toISOString() }).is("read_at", null));
}

export async function markRead(id: string, at: Date): Promise<void> {
  check(await browserClient().from("notifications").update({ read_at: at.toISOString() }).eq("id", id));
}

/** Start / Not now / Plan it: the buttons go away and it counts as read. */
export async function markActed(id: string, at: Date): Promise<void> {
  const iso = at.toISOString();
  check(await browserClient().from("notifications").update({ acted_at: iso, read_at: iso }).eq("id", id));
}

/** Snooze 15 min: hidden now; the scheduled job brings it back, unread, 15 minutes later. */
export async function snooze(id: string, at: Date): Promise<void> {
  const until = new Date(at.getTime() + SNOOZE_MINUTES * 60000).toISOString();
  check(
    await browserClient().from("notifications").update({ read_at: at.toISOString(), snoozed_until: until }).eq("id", id),
  );
}

/** Saves this device's push address (replacing an old one for the same address). */
export async function savePushSubscription(userId: string, sub: PushSubscriptionJSON): Promise<void> {
  if (!sub.endpoint || !sub.keys) return;
  const supabase = browserClient();
  // Replace our own row for this address, if any (signing out removes it, see push.ts).
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  const res = await supabase
    .from("push_subscriptions")
    .insert({ user_id: userId, endpoint: sub.endpoint, keys: sub.keys });
  if (res.error) console.error(res.error); // not worth a message: notifications still show in the app
}

/** On sign out: this device stops getting this user's pushes. */
export async function removePushSubscription(endpoint: string): Promise<void> {
  await browserClient().from("push_subscriptions").delete().eq("endpoint", endpoint);
}
