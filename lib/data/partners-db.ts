/**
 * Partners in the database (browser only). A partner's tasks, profile and goals are read ONLY
 * through the security-definer functions (get_partner_list, get_partner_week,
 * get_partner_activity, …), which check the partnership and apply the privacy rules.
 * Each function throws an Error with a friendly message when something fails.
 */
import type { RealtimeChannel, RealtimeClient } from "@supabase/supabase-js";
import type { PartnerTaskRow } from "./db";
import {
  buildPartner,
  friendlyPartnerError,
  toInviteInfo,
  type ActivityRow,
  type PartnerListRow,
} from "./partners";
import { browserClient, liveClient } from "./supabase/browser";
import type { InviteInfo, Partner, ShareLevel } from "./types";

const LOAD_FAILED = "Couldn't load your partners. Check your connection and reload the page.";
const SAVE_FAILED = "Couldn't save that. Check your connection and try again.";

function fail(error: { message?: string } | null, fallback: string): never {
  console.error(error);
  throw new Error(friendlyPartnerError(error?.message, fallback));
}

/** Your partners, each with the 7 days from their today. */
export async function loadPartners(): Promise<Partner[]> {
  const supabase = browserClient();
  const list = await supabase.rpc("get_partner_list");
  if (list.error) fail(list.error, LOAD_FAILED);
  const rows = (list.data ?? []) as PartnerListRow[];
  const weeks = await Promise.all(
    rows.map((r) => supabase.rpc("get_partner_week", { partner_id: r.partner_id, week_start: r.today })),
  );
  return rows.map((r, i) => {
    const w = weeks[i];
    if (w.error) fail(w.error, LOAD_FAILED);
    return buildPartner(r, (w.data ?? []) as PartnerTaskRow[]);
  });
}

/** The Recent activity feed (last 7 days). */
export async function loadActivity(): Promise<ActivityRow[]> {
  const res = await browserClient().rpc("get_partner_activity");
  if (res.error) fail(res.error, LOAD_FAILED);
  return (res.data ?? []) as ActivityRow[];
}

/** Your invite code (a new one is made when the last was used or is about to expire). */
export async function loadMyInvite(): Promise<string> {
  const res = await browserClient().rpc("get_my_invite");
  const code = res.data?.[0]?.code;
  if (res.error || !code) fail(res.error, "Couldn't make your invite link. Check your connection and reload the page.");
  return code;
}

/** What /join/<code> shows. */
export async function loadInvite(code: string): Promise<InviteInfo> {
  const res = await browserClient().rpc("get_invite", { invite_code: code });
  if (res.error) fail(res.error, "Couldn't open this invite. Check your connection and reload the page.");
  return toInviteInfo(res.data?.[0]);
}

/** Accepts an invite, letting the inviter see `share`. Returns the inviter's id. */
export async function acceptInvite(code: string, share: ShareLevel): Promise<string> {
  const res = await browserClient().rpc("accept_invite", { invite_code: code, share });
  if (res.error || !res.data) fail(res.error, "Couldn't accept the invite. Check your connection and try again.");
  return res.data;
}

/** The partnership row's id (members can read it). */
async function partnershipId(me: string, partnerId: string): Promise<string> {
  const [a, b] = [me, partnerId].sort();
  const res = await browserClient().from("partnerships").select("id").eq("user_a", a).eq("user_b", b).single();
  if (res.error) fail(res.error, SAVE_FAILED);
  return res.data.id;
}

/** What you let this partner see. */
export async function setShareLevel(me: string, partnerId: string, level: ShareLevel): Promise<void> {
  const pid = await partnershipId(me, partnerId);
  const res = await browserClient()
    .from("partnership_settings")
    .upsert({ partnership_id: pid, user_id: me, share_level: level });
  if (res.error) fail(res.error, SAVE_FAILED);
}

/** Ends the partnership for both people (their settings and shared goal go with it). */
export async function removePartner(me: string, partnerId: string): Promise<void> {
  const [a, b] = [me, partnerId].sort();
  const res = await browserClient().from("partnerships").delete().eq("user_a", a).eq("user_b", b);
  if (res.error) fail(res.error, "Couldn't remove this partner. Check your connection and try again.");
}

export async function sendReaction(partnerId: string, kind: "cheer" | "nudge", taskId: string | null): Promise<void> {
  const res = await browserClient().rpc("send_reaction", {
    partner_id: partnerId,
    kind,
    ...(taskId ? { about_task: taskId } : {}),
  });
  if (res.error) fail(res.error, "Couldn't send that. Check your connection and try again.");
}

export async function setSharedGoal(partnerId: string, title: string, target: number): Promise<void> {
  const res = await browserClient().rpc("set_shared_goal", { partner_id: partnerId, goal_title: title, target });
  if (res.error) fail(res.error, SAVE_FAILED);
}

export async function deleteSharedGoal(partnerId: string): Promise<void> {
  const res = await browserClient().rpc("delete_shared_goal", { partner_id: partnerId });
  if (res.error) fail(res.error, SAVE_FAILED);
}

/** +1 (or -1 to undo) on your own count for this week. */
export async function bumpSharedGoal(partnerId: string, delta: 1 | -1): Promise<void> {
  const res = await browserClient().rpc("bump_shared_goal", { partner_id: partnerId, delta });
  if (res.error) fail(res.error, SAVE_FAILED);
}

/**
 * Live updates (Supabase Realtime, private channels). The messages carry no data, only
 * "something changed"; the app then loads again through the functions above.
 *   user:<you>       → onPartners (partners, levels, goals) / onNotification, and onOwnTasks /
 *                      onAccount (you changed tasks or categories, perhaps on another device)
 *   partner:<them>   → onPartnerTasks (one of your partners changed their tasks)
 * Returns a function that updates which partners are listened to, and one that stops it all.
 */
export function listenForChanges(
  userId: string,
  on: { partners: () => void; partnerTasks: () => void; notification: () => void; ownTasks: () => void; account: () => void },
): { setPartners: (ids: string[]) => void; stop: () => void } {
  const channels = new Map<string, RealtimeChannel>();
  let stopped = false;

  const open = (live: RealtimeClient, topic: string, events: Record<string, () => void>) => {
    if (stopped || channels.has(topic)) return;
    let ch = live.channel(topic, { config: { private: true } });
    for (const [event, fn] of Object.entries(events)) ch = ch.on("broadcast", { event }, fn);
    ch.subscribe();
    channels.set(topic, ch);
  };
  const close = (topic: string) => {
    const ch = channels.get(topic);
    if (ch) void liveClient().then((live) => live.removeChannel(ch));
    channels.delete(topic);
  };
  // Private channels check who may listen using the signed-in user's token.
  const ready = async (then: (live: RealtimeClient) => void) => {
    try {
      const live = await liveClient();
      await live.setAuth();
      then(live);
    } catch (e) {
      console.error(e); // no live updates for now; everything still loads when a page opens
    }
  };

  void ready((live) => {
    open(live, `user:${userId}`, {
      partners: on.partners,
      notification: on.notification,
      tasks: on.ownTasks,
      account: on.account,
    });
  });

  return {
    setPartners(ids) {
      const wanted = new Set(ids.map((id) => `partner:${id}`));
      for (const topic of channels.keys()) if (topic.startsWith("partner:") && !wanted.has(topic)) close(topic);
      void ready((live) => {
        for (const topic of wanted) open(live, topic, { tasks: on.partnerTasks });
      });
    },
    stop() {
      stopped = true;
      for (const topic of [...channels.keys()]) close(topic);
    },
  };
}
