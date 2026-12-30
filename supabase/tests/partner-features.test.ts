/**
 * Phase 10: invites, partner list, cheers and nudges, shared goals, activity feed, removing a
 * partner and live-update channels. The privacy rules are tested again through every new way
 * a partner's data can reach you: private tasks never, 'busy' shows only busy/free.
 */
import { describe, expect, it } from "vitest";
import { asAdmin, asAnon, asUser, createTask, createUser, type Db, connectDb, expectError } from "./helpers";

const db = connectDb();

async function myInvite(d: Db, user: string): Promise<string> {
  await asUser(d, user);
  const { rows } = await d.query("select * from public.get_my_invite()");
  return rows[0].code;
}

async function accept(d: Db, user: string, code: string, share: "full" | "busy" = "full") {
  await asUser(d, user);
  await d.query("select public.accept_invite($1, $2)", [code, share]);
}

/** A invites B; B accepts, letting A see `bShares`. A's own default decides what B sees. */
async function pair(opts: { aDefault?: "full" | "busy"; bShares?: "full" | "busy" } = {}) {
  const a = await createUser(db(), { name: "Ada", timezone: "Africa/Lagos" });
  const b = await createUser(db(), { name: "Ben", timezone: "Europe/London" });
  await asAdmin(db());
  await db().query("update public.profiles set share_level = $2 where id = $1", [a, opts.aDefault ?? "full"]);
  await accept(db(), b, await myInvite(db(), a), opts.bShares ?? "full");
  return { a, b };
}

async function list(d: Db, user: string) {
  await asUser(d, user);
  return (await d.query("select * from public.get_partner_list()")).rows;
}

async function activity(d: Db, user: string) {
  await asUser(d, user);
  return (await d.query("select * from public.get_partner_activity()")).rows;
}

async function notifications(d: Db, user: string) {
  await asUser(d, user);
  return (await d.query("select type, payload from public.notifications order by created_at")).rows;
}

/** A task for `user` happening now-ish today (their timezone), optionally done. */
async function todayTask(d: Db, user: string, title: string, opts: { done?: boolean; isPrivate?: boolean } = {}) {
  const id = await createTask(d, user, {
    title,
    start: new Date(Date.now() - 30 * 60000).toISOString(),
    end: new Date(Date.now() + 30 * 60000).toISOString(),
    is_private: opts.isPrivate,
  });
  if (opts.done) {
    await asUser(d, user);
    await d.query("update public.tasks set status = 'done', completed_at = now() where id = $1", [id]);
  }
  return id;
}

describe("invite codes", () => {
  it("are 10 characters with no look-alikes and never the user's name", async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const u = await createUser(db(), { name: "Kemi" });
      const code = await myInvite(db(), u);
      expect(code).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
      expect(code).not.toContain("kemi");
      codes.add(code);
    }
    expect(codes.size).toBe(8);
  });

  it("the same code comes back until it is used, then a new one", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    const first = await myInvite(db(), a);
    expect(await myInvite(db(), a)).toBe(first);
    await accept(db(), b, first);
    const next = await myInvite(db(), a);
    expect(next).not.toBe(first);
  });

  it("an expired code is replaced and can't be accepted", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    const code = await myInvite(db(), a);
    await asAdmin(db());
    await db().query("update public.invites set expires_at = now() - interval '1 minute' where code = $1", [code]);
    await asUser(db(), b);
    const info = await db().query("select * from public.get_invite($1)", [code]);
    expect(info.rows[0].state).toBe("expired");
    expect(await expectError(db(), "select public.accept_invite($1, 'full')", [code])).toMatch(/invite_expired/);
    expect(await myInvite(db(), a)).not.toBe(code);
  });

  it("get_invite shows the inviter, and the right state for every case", async () => {
    const a = await createUser(db(), { name: "Ada" });
    const b = await createUser(db());
    const c = await createUser(db());
    const code = await myInvite(db(), a);

    await asUser(db(), b);
    let r = (await db().query("select * from public.get_invite($1)", [code])).rows[0];
    expect(r).toMatchObject({ state: "ok", inviter_id: a, inviter_name: "Ada" });
    r = (await db().query("select * from public.get_invite('zzzzzzzzzz')")).rows[0];
    expect(r.state).toBe("missing");
    expect(r.inviter_name).toBeNull();

    await asUser(db(), a);
    expect((await db().query("select state from public.get_invite($1)", [code])).rows[0].state).toBe("own");

    await accept(db(), b, code);
    await asUser(db(), b);
    expect((await db().query("select state from public.get_invite($1)", [code])).rows[0].state).toBe("partners");
    await asUser(db(), c);
    expect((await db().query("select state from public.get_invite($1)", [code])).rows[0].state).toBe("used");
  });

  it("a code works once, not for its owner, and not twice for the same pair", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    const c = await createUser(db());
    const code = await myInvite(db(), a);

    await asUser(db(), a);
    expect(await expectError(db(), "select public.accept_invite($1, 'full')", [code])).toMatch(/invite_own/);

    await accept(db(), b, code);
    await asUser(db(), c);
    expect(await expectError(db(), "select public.accept_invite($1, 'full')", [code])).toMatch(/invite_used/);

    const second = await myInvite(db(), a);
    await asUser(db(), b);
    expect(await expectError(db(), "select public.accept_invite($1, 'full')", [second])).toMatch(/already_partners/);
  });

  it("signed-out visitors can't look up or accept codes, and nobody can read other people's invites", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    const code = await myInvite(db(), a);
    await asAnon(db());
    expect(await expectError(db(), "select * from public.get_invite($1)", [code])).toMatch(/permission denied/);
    expect(await expectError(db(), "select public.accept_invite($1, 'full')", [code])).toMatch(/permission denied/);
    await asUser(db(), b);
    expect((await db().query("select * from public.invites")).rows).toHaveLength(0);
  });

  it("codes are only made by the server, so nobody can pick a code or an expiry date", async () => {
    const a = await createUser(db());
    await asUser(db(), a);
    expect(
      await expectError(db(), "insert into public.invites (code, inviter_id, expires_at) values ('abcdefghjk', $1, now() + interval '9 years')", [a]),
    ).toMatch(/permission denied/);
  });

  it("accepting saves both share levels and tells the inviter", async () => {
    const { a, b } = await pair({ aDefault: "busy", bShares: "full" });
    const [forA] = await list(db(), a);
    expect(forA).toMatchObject({ partner_id: b, name: "Ben", their_level: "full", my_level: "busy" });
    const [forB] = await list(db(), b);
    expect(forB).toMatchObject({ partner_id: a, their_level: "busy", my_level: "full" });

    const n = await notifications(db(), a);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ type: "partner_joined", payload: { partner_id: b, partner_name: "Ben" } });
  });

  it("no join notification when the inviter turned Friend activity off", async () => {
    const a = await createUser(db());
    const b = await createUser(db());
    await asAdmin(db());
    await db().query("update public.profiles set notify_friend_activity = false where id = $1", [a]);
    await accept(db(), b, await myInvite(db(), a));
    expect(await notifications(db(), a)).toHaveLength(0);
  });
});

describe("partner list", () => {
  it("only lists your own partners", async () => {
    const { a } = await pair();
    const c = await createUser(db());
    expect(await list(db(), a)).toHaveLength(1);
    expect(await list(db(), c)).toHaveLength(0);
  });

  it("streak counts days in a row with a finished task", async () => {
    const { a, b } = await pair();
    // Ben finished something yesterday and the day before (London time), nothing today yet.
    for (const daysAgo of [1, 2]) {
      const start = new Date(Date.now() - daysAgo * 86400000);
      const id = await createTask(db(), b, { title: "Run", start: start.toISOString(), end: new Date(start.getTime() + 1800000).toISOString() });
      await db().query("update public.tasks set status = 'done', completed_at = now() where id = $1", [id]);
    }
    const [row] = await list(db(), a);
    expect(row.streak).toBe(2);
  });

  it("someone else's profile still can't be read directly", async () => {
    const { a, b } = await pair();
    await asUser(db(), a);
    const { rows } = await db().query("select * from public.profiles where id = $1", [b]);
    expect(rows).toHaveLength(0);
  });
});

describe("privacy rules (again)", () => {
  it("a private task is never shown to a partner: not in their day, feed or cheers", async () => {
    const { a, b } = await pair({ aDefault: "full" });
    const secret = await todayTask(db(), a, "Doctor visit", { done: true, isPrivate: true });
    await todayTask(db(), a, "Thesis writing", { done: true });

    const [me] = await list(db(), b);
    await asUser(db(), b);
    const day = (await db().query("select * from public.get_partner_day($1, $2)", [a, me.today])).rows;
    expect(day.map((r) => r.title)).toEqual(["Thesis writing"]);

    const feed = await activity(db(), b);
    expect(feed.map((r) => r.task_title)).toContain("Thesis writing");
    expect(JSON.stringify(feed)).not.toContain("Doctor");

    // Even if Ben guesses the private task's id, the cheer doesn't attach it.
    await asUser(db(), b);
    await db().query("select public.send_reaction($1, 'cheer', $2)", [a, secret]);
    const n = await notifications(db(), a);
    const cheer = n.find((x) => x.type === "cheer");
    expect(cheer.payload.task_id).toBeNull();
    await asUser(db(), a);
    const r = await db().query("select task_id from public.reactions");
    expect(r.rows[0].task_id).toBeNull();
  });

  it("'busy' shows only Busy: no names, done/not done, or finished tasks in the feed", async () => {
    const { a, b } = await pair({ aDefault: "busy" });
    const t = await todayTask(db(), a, "Thesis writing", { done: true });

    const [me] = await list(db(), b);
    expect(me.their_level).toBe("busy");
    await asUser(db(), b);
    const day = (await db().query("select * from public.get_partner_day($1, $2)", [a, me.today])).rows;
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({ title: "Busy", status: null, task_id: null, color: null, category_name: null });

    const feed = await activity(db(), b);
    expect(feed.filter((r) => r.kind === "finished")).toHaveLength(0);
    expect(JSON.stringify(feed)).not.toContain("Thesis");

    // A nudge naming the task id is sent without it.
    await asUser(db(), b);
    await db().query("select public.send_reaction($1, 'nudge', $2)", [a, t]);
    const nudge = (await notifications(db(), a)).find((x) => x.type === "nudge");
    expect(nudge.payload.task_title).toBeNull();
  });

  it("changing the level for one partner takes effect at once", async () => {
    const { a, b } = await pair({ aDefault: "full" });
    await todayTask(db(), a, "Thesis writing");
    const [me] = await list(db(), b);
    const day = async () => {
      await asUser(db(), b);
      return (await db().query("select title from public.get_partner_day($1, $2)", [a, me.today])).rows;
    };
    expect((await day())[0].title).toBe("Thesis writing");

    await asUser(db(), a);
    await db().query("update public.partnership_settings set share_level = 'busy' where user_id = $1", [a]);
    expect((await day())[0].title).toBe("Busy");
  });

  it("you can't change what your partner shares with you", async () => {
    const { a, b } = await pair({ aDefault: "busy" });
    await asUser(db(), b);
    const r = await db().query("update public.partnership_settings set share_level = 'full' where user_id = $1", [a]);
    expect(r.rowCount).toBe(0);
    expect((await list(db(), b))[0].their_level).toBe("busy");
  });
});

describe("cheers and nudges", () => {
  it("creates a notification for the partner, with the task when you may see it", async () => {
    const { a, b } = await pair();
    const t = await todayTask(db(), a, "Lab meeting", { done: true });
    await asUser(db(), b);
    await db().query("select public.send_reaction($1, 'cheer', $2)", [a, t]);
    const n = (await notifications(db(), a)).find((x) => x.type === "cheer");
    expect(n.payload).toMatchObject({ from_id: b, from_name: "Ben", task_id: t, task_title: "Lab meeting" });
    const [row] = await list(db(), b);
    expect(row).toMatchObject({ cheered_today: true, nudged_today: false });
    const feed = await activity(db(), a);
    expect(feed.find((r) => r.kind === "cheer")).toMatchObject({ partner_id: b, task_title: "Lab meeting" });
  });

  it("each kind once a day per partner", async () => {
    const { a, b } = await pair();
    await asUser(db(), b);
    await db().query("select public.send_reaction($1, 'cheer')", [a]);
    expect(await expectError(db(), "select public.send_reaction($1, 'cheer')", [a])).toMatch(/already_sent/);
    await db().query("select public.send_reaction($1, 'nudge')", [a]);
  });

  it("only to partners, and never by writing the table directly", async () => {
    const { a, b } = await pair();
    const c = await createUser(db());
    await asUser(db(), c);
    expect(await expectError(db(), "select public.send_reaction($1, 'nudge')", [a])).toMatch(/not_partners/);
    await asUser(db(), b);
    expect(
      await expectError(db(), "insert into public.reactions (from_user, to_user, kind) values ($1, $2, 'cheer')", [b, a]),
    ).toMatch(/permission denied/);
    expect(
      await expectError(db(), "insert into public.notifications (user_id, type) values ($1, 'cheer')", [a]),
    ).toMatch(/permission denied/);
  });
});

describe("shared goals", () => {
  it("either partner sets it; each +1 counts for its owner, kept between 0 and the target", async () => {
    const { a, b } = await pair();
    await asUser(db(), a);
    await db().query("select public.set_shared_goal($1, 'Gym', 2)", [b]);
    await db().query("select public.bump_shared_goal($1, 1)", [b]);
    await db().query("select public.bump_shared_goal($1, 1)", [b]);
    await db().query("select public.bump_shared_goal($1, 1)", [b]); // already at the target
    await asUser(db(), b);
    await db().query("select public.bump_shared_goal($1, -1)", [a]); // can't go under 0
    await db().query("select public.set_shared_goal($1, 'Gym 3 times', 3)", [a]);

    const [forA] = await list(db(), a);
    expect(forA).toMatchObject({ goal_title: "Gym 3 times", goal_target: 3, goal_mine: 2, goal_theirs: 0 });
    const [forB] = await list(db(), b);
    expect(forB).toMatchObject({ goal_mine: 0, goal_theirs: 2 });
  });

  it("last week's count doesn't carry over", async () => {
    const { a, b } = await pair();
    await asUser(db(), a);
    await db().query("select public.set_shared_goal($1, 'Gym', 4)", [b]);
    await db().query("select public.bump_shared_goal($1, 1)", [b]);
    await asAdmin(db());
    await db().query("update public.goal_progress set week_start = week_start - 7");
    expect((await list(db(), a))[0].goal_mine).toBe(0);
  });

  it("only partners can set, change or delete it, and only through the functions", async () => {
    const { a, b } = await pair();
    const c = await createUser(db());
    await asUser(db(), a);
    await db().query("select public.set_shared_goal($1, 'Gym', 4)", [b]);
    await asUser(db(), c);
    expect(await expectError(db(), "select public.set_shared_goal($1, 'Hack', 4)", [a])).toMatch(/not_partners/);
    expect(await expectError(db(), "select public.bump_shared_goal($1, 1)", [a])).toMatch(/not_partners/);
    expect((await db().query("select * from public.shared_goals")).rows).toHaveLength(0);
    await asUser(db(), b);
    expect(await expectError(db(), "update public.shared_goals set target_count = 99")).toMatch(/permission denied/);
    await db().query("select public.delete_shared_goal($1)", [a]);
    expect((await list(db(), a))[0].goal_title).toBeNull();
  });
});

describe("removing a partner", () => {
  it("either person can; afterwards neither sees anything of the other", async () => {
    const { a, b } = await pair();
    await todayTask(db(), a, "Thesis writing");
    const [me] = await list(db(), b);
    await asUser(db(), b);
    await db().query("delete from public.partnerships");

    expect(await list(db(), a)).toHaveLength(0);
    expect(await list(db(), b)).toHaveLength(0);
    await asUser(db(), b);
    expect((await db().query("select * from public.get_partner_day($1, $2)", [a, me.today])).rows).toHaveLength(0);
    expect(await expectError(db(), "select public.send_reaction($1, 'cheer')", [a])).toMatch(/not_partners/);
    expect((await activity(db(), b)).filter((r) => r.partner_id === a)).toHaveLength(0);
  });
});

describe("live update channels", () => {
  async function canListen(d: Db, user: string, topic: string): Promise<boolean> {
    await asUser(d, user);
    return (await d.query("select private.can_listen($1) as ok", [topic])).rows[0].ok;
  }

  it("you hear your own channel and your partners' task channels, nothing else", async () => {
    const { a, b } = await pair();
    const c = await createUser(db());
    expect(await canListen(db(), a, `user:${a}`)).toBe(true);
    expect(await canListen(db(), a, `user:${b}`)).toBe(false);
    expect(await canListen(db(), a, `partner:${b}`)).toBe(true);
    expect(await canListen(db(), c, `partner:${b}`)).toBe(false);
    expect(await canListen(db(), a, "partner:not-a-uuid")).toBe(false);
  });

  it("task changes send a data-free signal to partners; private-only changes send none", async (ctx) => {
    // realtime.messages is split into daily parts that the Realtime service creates while it
    // runs. After a long idle spell there may be none for today; signals are then dropped
    // (harmless: they carry no data) and this test can't check them.
    await asAdmin(db());
    const part = await db().query(
      "select 1 from pg_inherits where inhparent = 'realtime.messages'::regclass and inhrelid::regclass::text = 'realtime.messages_' || to_char(now() at time zone 'UTC', 'YYYY_MM_DD')",
    );
    if (part.rowCount === 0) ctx.skip("Realtime hasn't run today (no messages partition); open the app once and run again");
    const { a } = await pair();
    const count = async () => {
      await asAdmin(db());
      return Number(
        (await db().query("select count(*) from realtime.messages where topic = $1", [`partner:${a}`])).rows[0].count,
      );
    };
    const before = await count();
    await todayTask(db(), a, "Doctor visit", { isPrivate: true });
    expect(await count()).toBe(before);
    await todayTask(db(), a, "Thesis writing");
    expect(await count()).toBe(before + 1);
    await asAdmin(db());
    const { rows } = await db().query(
      "select payload from realtime.messages where topic = $1 order by inserted_at desc limit 1",
      [`partner:${a}`],
    );
    expect(JSON.stringify(rows[0].payload)).not.toContain("Thesis");
  });
});
