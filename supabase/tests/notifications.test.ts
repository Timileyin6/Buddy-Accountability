/**
 * Phase 11: the scheduled job (private.run_notifications), snooze, push hand-over and who may
 * touch notifications. The job is run at chosen times, so nothing depends on the real clock
 * (except streaks, which count up to the real today).
 */
import { describe, expect, it } from "vitest";
import { asAdmin, asAnon, asUser, createTask, createUser, type Db, connectDb, expectError } from "./helpers";

const db = connectDb();

/** Runs the job as if it were `at`. */
async function run(d: Db, at: string) {
  await asAdmin(d);
  await d.query("select private.run_notifications($1)", [at]);
}

async function mine(d: Db, user: string) {
  await asAdmin(d);
  return (
    await d.query(
      "select type, payload, read_at, snoozed_until, created_at, pushed_at from public.notifications where user_id = $1 order by created_at",
      [user],
    )
  ).rows as { type: string; payload: Record<string, unknown>; read_at: Date | null; snoozed_until: Date | null; created_at: Date; pushed_at: Date | null }[];
}

/** A Lagos user (UTC+1, no clock changes) with one task, reminder 10 min before. */
async function lagosTask(opts: { start?: string; end?: string; reminder?: number | null; repeat?: "daily" } = {}) {
  const u = await createUser(db(), { name: "Ada", timezone: "Africa/Lagos" });
  const t = await createTask(db(), u, {
    title: "Gym",
    start: opts.start ?? "2027-01-04T17:00:00+01:00",
    end: opts.end ?? "2027-01-04T18:00:00+01:00",
    repeat_freq: opts.repeat,
  });
  await asAdmin(db());
  await db().query("update public.tasks set reminder_minutes = $2 where id = $1", [
    t,
    opts.reminder === undefined ? 10 : opts.reminder,
  ]);
  return { u, t };
}

describe("task reminders", () => {
  it("arrive at start − reminder minutes, once, with the designed text", async () => {
    const { u, t } = await lagosTask();
    await run(db(), "2027-01-04T16:49:00+01:00");
    expect(await mine(db(), u)).toHaveLength(0);

    await run(db(), "2027-01-04T16:50:00+01:00");
    await run(db(), "2027-01-04T16:51:00+01:00"); // the next minute: nothing new
    const n = await mine(db(), u);
    expect(n).toHaveLength(1);
    expect(n[0].type).toBe("reminder");
    expect(n[0].payload).toMatchObject({ task_id: t, occurrence_date: "2027-01-04", title: "Gym", text: "Gym starts in 10 minutes." });
    expect(n[0].payload.color).toMatch(/^#/);
  });

  it("are sent a few minutes late if the job missed a beat, but not after 10 minutes", async () => {
    const late = await lagosTask();
    await run(db(), "2027-01-04T16:53:00+01:00");
    expect((await mine(db(), late.u))[0].payload.text).toBe("Gym starts in 7 minutes.");

    const tooLate = await lagosTask();
    await run(db(), "2027-01-04T17:01:00+01:00");
    expect(await mine(db(), tooLate.u)).toHaveLength(0);
  });

  it("are not sent when Task reminders is off, the task has no reminder, or it is done", async () => {
    const off = await lagosTask();
    await asAdmin(db());
    await db().query("update public.profiles set notify_reminders = false where id = $1", [off.u]);

    const none = await lagosTask({ reminder: null });

    const done = await lagosTask();
    await asAdmin(db());
    await db().query("update public.tasks set status = 'done', completed_at = '2027-01-04T12:00:00Z' where id = $1", [done.t]);

    await run(db(), "2027-01-04T16:50:00+01:00");
    for (const x of [off, none, done]) expect(await mine(db(), x.u)).toHaveLength(0);
  });

  it("come for each day of a repeating task, skipping a day marked done", async () => {
    const { u, t } = await lagosTask({ repeat: "daily" });
    await asAdmin(db());
    await db().query(
      "insert into public.task_exceptions (task_id, occurrence_date, status, completed_at) values ($1, '2027-01-05', 'done', now())",
      [t],
    );
    await run(db(), "2027-01-04T16:50:00+01:00");
    await run(db(), "2027-01-05T16:50:00+01:00");
    await run(db(), "2027-01-06T16:50:00+01:00");
    const days = (await mine(db(), u)).map((n) => n.payload.occurrence_date);
    expect(days).toEqual(["2027-01-04", "2027-01-06"]);
  });

  it("Snooze 15 min brings the reminder back, unread, 15 minutes later with new text", async () => {
    const { u } = await lagosTask();
    await run(db(), "2027-01-04T16:50:00+01:00");

    // What the app does for "Snooze 15 min" (as the signed-in user).
    await asUser(db(), u);
    await db().query(
      "update public.notifications set read_at = $1, snoozed_until = $1::timestamptz + interval '15 minutes'",
      ["2027-01-04T16:52:00+01:00"],
    );

    await run(db(), "2027-01-04T17:06:00+01:00");
    expect((await mine(db(), u))[0].snoozed_until).not.toBeNull();

    await run(db(), "2027-01-04T17:07:00+01:00");
    const n = await mine(db(), u);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ read_at: null, snoozed_until: null, pushed_at: null });
    expect(n[0].created_at.toISOString()).toBe("2027-01-04T16:07:00.000Z");
    expect(n[0].payload.text).toBe("Gym started 7 minutes ago.");
  });
});

describe("morning summary", () => {
  async function dayOfTasks(tz = "America/New_York") {
    const u = await createUser(db(), { timezone: tz });
    // Tuesday 5 January 2027 where the user is (New York is UTC−5 in January).
    await createTask(db(), u, { title: "Gym", start: "2027-01-05T17:00:00-05:00", end: "2027-01-05T18:00:00-05:00" });
    await createTask(db(), u, { title: "Study block", start: "2027-01-05T09:00:00-05:00", end: "2027-01-05T10:30:00-05:00" });
    await createTask(db(), u, { title: "Tomorrow", start: "2027-01-06T09:00:00-05:00", end: "2027-01-06T10:00:00-05:00" });
    return u;
  }

  it("comes at 7 AM in the user's timezone, not at 6:59, and only once", async () => {
    const u = await dayOfTasks();
    await run(db(), "2027-01-05T06:59:00-05:00");
    expect(await mine(db(), u)).toHaveLength(0);

    await run(db(), "2027-01-05T07:00:00-05:00");
    await run(db(), "2027-01-05T07:01:00-05:00");
    const n = await mine(db(), u);
    expect(n).toHaveLength(1);
    expect(n[0].type).toBe("morning_summary");
    expect(n[0].payload).toMatchObject({
      count: 2,
      text: "Good morning. You have 2 tasks today, starting with Study block at 9:00 AM.",
    });
  });

  it("is skipped on a day with nothing planned, and when Morning summary is off", async () => {
    const empty = await createUser(db(), { timezone: "America/New_York" });
    const off = await dayOfTasks();
    await asAdmin(db());
    await db().query("update public.profiles set notify_morning_summary = false where id = $1", [off]);
    await run(db(), "2027-01-05T07:00:00-05:00");
    expect(await mine(db(), empty)).toHaveLength(0);
    expect(await mine(db(), off)).toHaveLength(0);
  });
});

describe("weekly summary", () => {
  it("comes on Sunday at 6 PM in the user's timezone, naming the category with most time done", async () => {
    const u = await createUser(db(), { timezone: "Africa/Lagos" });
    const short = await createTask(db(), u, { start: "2027-01-05T09:00:00+01:00", end: "2027-01-05T10:00:00+01:00" });
    const long = await createTask(db(), u, { start: "2027-01-06T09:00:00+01:00", end: "2027-01-06T12:00:00+01:00" });
    await asAdmin(db());
    const cats = (await db().query("select id, name from public.categories where user_id = $1 order by position", [u])).rows;
    await db().query("update public.tasks set category_id = $2, status = 'done', completed_at = now() where id = $1", [short, cats[0].id]);
    await db().query("update public.tasks set category_id = $2, status = 'done', completed_at = now() where id = $1", [long, cats[1].id]);

    await run(db(), "2027-01-10T17:59:00+01:00"); // Sunday, too early
    await run(db(), "2027-01-09T18:00:00+01:00"); // Saturday
    expect(await mine(db(), u)).toHaveLength(0);

    await run(db(), "2027-01-10T18:00:00+01:00");
    await run(db(), "2027-01-10T18:05:00+01:00");
    const n = await mine(db(), u);
    expect(n).toHaveLength(1);
    expect(n[0].payload.text).toBe(`Your weekly summary is ready. ${cats[1].name} took the most time.`);
  });

  it("says just that it is ready when nothing was done, and respects the toggle", async () => {
    const u = await createUser(db(), { timezone: "Africa/Lagos" });
    const off = await createUser(db(), { timezone: "Africa/Lagos" });
    await asAdmin(db());
    await db().query("update public.profiles set notify_weekly_summary = false where id = $1", [off]);
    await run(db(), "2027-01-10T18:00:00+01:00");
    expect((await mine(db(), u))[0].payload.text).toBe("Your weekly summary is ready.");
    expect(await mine(db(), off)).toHaveLength(0);
  });
});

describe("streaks", () => {
  /** Finished tasks on each of the last `days` days, the last one just now. */
  async function streakOf(days: number, alerts = true) {
    const u = await createUser(db(), { timezone: "UTC" });
    await asAdmin(db());
    await db().query("update public.profiles set notify_streak_alerts = $2 where id = $1", [u, alerts]);
    for (let i = days - 1; i >= 0; i--) {
      const start = new Date(Date.now() - i * 86400000);
      start.setUTCHours(0, 30, 0, 0);
      const t = await createTask(db(), u, { start: start.toISOString(), end: new Date(start.getTime() + 1800000).toISOString() });
      await asAdmin(db());
      await db().query("update public.tasks set status = 'done', completed_at = $2 where id = $1", [
        t,
        i === 0 ? new Date() : start,
      ]);
    }
    return u;
  }

  it("notify at a milestone (5 days), once, and keep best_streak", async () => {
    const u = await streakOf(5);
    await run(db(), new Date().toISOString());
    await run(db(), new Date().toISOString());
    const n = await mine(db(), u);
    expect(n).toHaveLength(1);
    expect(n[0].payload.text).toBe("You hit a 5-day streak. Keep it going tomorrow.");
    const best = (await db().query("select best_streak from public.profiles where id = $1", [u])).rows[0];
    expect(best.best_streak).toBe(5);
  });

  it("stay quiet between milestones and when Streak alerts is off", async () => {
    const four = await streakOf(4);
    const off = await streakOf(3, false);
    await run(db(), new Date().toISOString());
    expect(await mine(db(), four)).toHaveLength(0);
    expect(await mine(db(), off)).toHaveLength(0);
  });

  it("milestones are 3, 5, 7, 14, 21, 30, then every 30 days", async () => {
    await asAdmin(db());
    const { rows } = await db().query(
      "select array_agg(n order by n) as m from generate_series(1, 120) n where private.is_streak_milestone(n)",
    );
    expect(rows[0].m).toEqual([3, 5, 7, 14, 21, 30, 60, 90, 120]);
  });
});

describe("friend activity text", () => {
  it("cheers, nudges and new partners get the designed sentences", async () => {
    const u = await createUser(db());
    await asAdmin(db());
    await db().query(
      `insert into public.notifications (user_id, type, payload) values
         ($1, 'cheer', '{"from_name":"Tolu","task_title":"Literature review"}'),
         ($1, 'nudge', '{"from_name":"Kemi","task_title":"CFA reading"}'),
         ($1, 'nudge', '{"from_name":"Kemi"}'),
         ($1, 'partner_joined', '{"partner_name":"Maya"}')`,
      [u],
    );
    const texts = (await mine(db(), u)).map((n) => n.payload.text).sort();
    expect(texts).toEqual([
      "Kemi nudged you about CFA reading.",
      "Kemi nudged you.",
      "Maya accepted your invite. You are now accountability partners.",
      "Tolu cheered you on for finishing Literature review.",
    ]);
  });
});

describe("push hand-over", () => {
  it("take_pushes gives each new notification once, per device, and only to the service role", async () => {
    const u = await createUser(db());
    const other = await createUser(db());
    await asUser(db(), u);
    await db().query(
      `insert into public.push_subscriptions (user_id, endpoint, keys) values
         ($1, 'https://push.example/a', '{"p256dh":"k1","auth":"a1"}'),
         ($1, 'https://push.example/b', '{"p256dh":"k2","auth":"a2"}')`,
      [u],
    );
    await asAdmin(db());
    await db().query(
      `insert into public.notifications (user_id, type, payload) values
         ($1, 'streak', '{"days":3}'), ($2, 'streak', '{"days":5}')`,
      [u, other],
    );
    await db().query("insert into public.notifications (user_id, type, payload, created_at) values ($1, 'streak', '{\"days\":7}', now() - interval '1 hour')", [u]);

    await asUser(db(), u);
    expect(await expectError(db(), "select * from public.take_pushes()")).toMatch(/permission denied/);

    await db().query("reset role");
    await db().query("set local role service_role");
    const first = (await db().query("select * from public.take_pushes()")).rows;
    const again = (await db().query("select * from public.take_pushes()")).rows;
    // Two devices for the new notification; the other user has none; the old one is never sent.
    expect(first.map((r) => r.endpoint).sort()).toEqual(["https://push.example/a", "https://push.example/b"]);
    expect(first[0]).toMatchObject({ body: "You hit a 3-day streak. Keep it going tomorrow.", url: "/notifications" });
    expect(again).toHaveLength(0);
  });
});

describe("who may touch notifications", () => {
  it("people read and mark only their own, and cannot create them", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    await asAdmin(db());
    await db().query("insert into public.notifications (user_id, type, payload) values ($1, 'streak', '{\"days\":3}')", [a]);

    await asUser(db(), b);
    expect((await db().query("select * from public.notifications")).rows).toHaveLength(0);
    const upd = await db().query("update public.notifications set read_at = now()");
    expect(upd.rowCount).toBe(0);
    expect(
      await expectError(db(), "insert into public.notifications (user_id, type) values ($1, 'streak')", [b]),
    ).toMatch(/permission denied/);

    await asUser(db(), a);
    expect((await db().query("update public.notifications set read_at = now()")).rowCount).toBe(1);
    expect(await expectError(db(), "update public.notifications set payload = '{}'")).toMatch(/permission denied/);
    expect(await expectError(db(), "update public.notifications set pushed_at = now()")).toMatch(/permission denied/);
  });

  it("push subscriptions are private to their owner; visitors have no access", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    await asUser(db(), a);
    await db().query("insert into public.push_subscriptions (user_id, endpoint, keys) values ($1, 'https://push.example/x', '{}')", [a]);
    await asUser(db(), b);
    expect((await db().query("select * from public.push_subscriptions")).rows).toHaveLength(0);
    expect(
      await expectError(db(), "insert into public.push_subscriptions (user_id, endpoint, keys) values ($1, 'https://push.example/y', '{}')", [a]),
    ).toMatch(/row-level security/);
    await asAnon(db());
    expect(await expectError(db(), "select * from public.push_subscriptions")).toMatch(/permission denied/);
  });

  it("a push address must be a normal https web address", async () => {
    const a = await createUser(db());
    await asUser(db(), a);
    const add = "insert into public.push_subscriptions (user_id, endpoint, keys) values ($1, $2, '{}')";
    for (const bad of ["http://push.example/x", "https://localhost/x", "https://127.0.0.1/x", "https://push.example:8080/x", "https://me@push.example/x", "file:///etc/passwd"]) {
      expect(await expectError(db(), add, [a, bad]), bad).toMatch(/push_subscriptions_endpoint_check/);
    }
    await db().query(add, [a, "https://fcm.googleapis.com/fcm/send/abc:DEF_1-2"]);
  });

  it("the app cannot run the scheduled job itself", async () => {
    const a = await createUser(db());
    await asUser(db(), a);
    expect(await expectError(db(), "select private.run_notifications()")).toMatch(/permission denied/);
  });
});
