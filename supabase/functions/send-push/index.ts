// send-push: sends waiting notifications as web push messages.
//
// Called every minute by pg_cron (private.call_push_sender) when something is waiting, with the
// shared secret in the x-cron-secret header. It takes the waiting notifications from the database
// (public.take_pushes, one row per notification per device), sends each one, and removes devices
// the push service says are gone (the user unsubscribed or reinstalled).
//
// Secrets (set by scripts/push-setup.mjs): CRON_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT. SUPABASE_URL and the service key are provided by Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type PushRow = { notification_id: string; endpoint: string; p256dh: string; auth: string; body: string; url: string };

function serviceKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<string, string>;
  return keys.default ?? Object.values(keys)[0] ?? "";
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("Forbidden", { status: 403 });
  }

  webpush.setVapidDetails(
    Deno.env.get("VAPID_SUBJECT") ?? "mailto:buddy@example.com",
    Deno.env.get("VAPID_PUBLIC_KEY")!,
    Deno.env.get("VAPID_PRIVATE_KEY")!,
  );

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), {
    auth: { persistSession: false },
  });
  const { data, error } = await supabase.rpc("take_pushes");
  if (error) {
    console.error(error);
    return new Response("Couldn't load notifications", { status: 500 });
  }

  const rows = (data ?? []) as PushRow[];
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    rows.map(async (r) => {
      try {
        await webpush.sendNotification(
          { endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } },
          JSON.stringify({ title: "Buddy", body: r.body, url: r.url, tag: r.notification_id }),
          { TTL: 60 * 60 },
        );
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(r.endpoint);
        else console.error("push failed", status, (e as Error).message);
      }
    }),
  );

  if (gone.length > 0) {
    const del = await supabase.from("push_subscriptions").delete().in("endpoint", gone);
    if (del.error) console.error(del.error);
  }

  return Response.json({ sent, removed: gone.length, failed: rows.length - sent - gone.length });
});
