import { describe, expect, it } from "vitest";
import { asAdmin, asAnon, asUser, createTask, createUser, expectError, connectDb } from "./helpers";

const db = connectDb();

describe("sign-up", () => {
  it("creates a profile and the six default categories", async () => {
    const a = await createUser(db(), { name: "Fiyin", timezone: "Africa/Lagos" });
    await asUser(db(), a);

    const profile = await db().query("select name, timezone, share_level from public.profiles");
    expect(profile.rows).toEqual([{ name: "Fiyin", timezone: "Africa/Lagos", share_level: "full" }]);

    const cats = await db().query("select name, color from public.categories order by position");
    expect(cats.rows).toEqual([
      { name: "Research", color: "#4F7CFF" },
      { name: "Classes", color: "#FF8A3D" },
      { name: "Study", color: "#E0A100" },
      { name: "Health", color: "#22B07D" },
      { name: "Work", color: "#A66CFF" },
      { name: "Personal", color: "#FF5C7A" },
    ]);
  });

  it("falls back to UTC for an unknown timezone", async () => {
    const a = await createUser(db(), { timezone: "Not/AZone" });
    await asAdmin(db());
    const { rows } = await db().query("select timezone from public.profiles where id = $1", [a]);
    expect(rows[0].timezone).toBe("UTC");
  });
});

describe("user B cannot see or change user A's data", () => {
  async function setup() {
    const a = await createUser(db(), { name: "A" });
    const b = await createUser(db(), { name: "B" });
    const task = await createTask(db(), a, {
      title: "A's secret thesis",
      notes: "A's notes",
      start: "2027-01-04T09:00:00Z",
      end: "2027-01-04T10:00:00Z",
      repeat_freq: "daily",
    });
    await asUser(db(), a);
    await db().query("insert into public.task_steps (task_id, label) values ($1, 'Step one')", [task]);
    await db().query(
      "insert into public.task_exceptions (task_id, occurrence_date, status) values ($1, '2027-01-05', 'done')",
      [task],
    );
    await db().query(
      "insert into public.focus_sessions (user_id, task_id, planned_seconds) values ($1, $2, 1500)",
      [a, task],
    );
    return { a, b, task };
  }

  it("A can read all of it", async () => {
    const { a } = await setup();
    await asUser(db(), a);
    for (const table of ["tasks", "task_steps", "task_exceptions", "focus_sessions"]) {
      const { rows } = await db().query(`select count(*)::int as n from public.${table}`);
      expect(rows[0].n, table).toBe(1);
    }
  });

  it("B reads none of A's tasks, notes, steps, exceptions or focus sessions", async () => {
    const { b } = await setup();
    await asUser(db(), b);
    for (const table of ["tasks", "task_steps", "task_exceptions", "focus_sessions"]) {
      const { rows } = await db().query(`select count(*)::int as n from public.${table}`);
      expect(rows[0].n, table).toBe(0);
    }
  });

  it("B can't read A's profile", async () => {
    const { a, b } = await setup();
    await asUser(db(), b);
    const { rows } = await db().query("select * from public.profiles where id = $1", [a]);
    expect(rows).toHaveLength(0);
  });

  it("B can't expand A's tasks", async () => {
    const { a, b } = await setup();
    await asUser(db(), b);
    const { rows } = await db().query(
      "select * from public.expand_tasks($1, '2027-01-01', '2027-02-01')",
      [a],
    );
    expect(rows).toHaveLength(0);
  });

  it("B's updates and deletes of A's task change nothing", async () => {
    const { b, task } = await setup();
    await asUser(db(), b);
    const upd = await db().query("update public.tasks set title = 'hacked' where id = $1", [task]);
    const del = await db().query("delete from public.tasks where id = $1", [task]);
    const step = await db().query("update public.task_steps set label = 'hacked' where task_id = $1", [task]);
    expect([upd.rowCount, del.rowCount, step.rowCount]).toEqual([0, 0, 0]);

    await asAdmin(db());
    const { rows } = await db().query("select title from public.tasks where id = $1", [task]);
    expect(rows[0].title).toBe("A's secret thesis");
  });

  it("B can't create rows that belong to A or hang off A's task", async () => {
    const { a, b, task } = await setup();
    await asUser(db(), b);
    expect(
      await expectError(
        db(),
        "insert into public.tasks (user_id, title, start_at, end_at) values ($1, 'x', now(), now() + interval '1 hour')",
        [a],
      ),
    ).toMatch(/row-level security/);
    expect(
      await expectError(db(), "insert into public.task_steps (task_id, label) values ($1, 'x')", [task]),
    ).toMatch(/row-level security/);
    expect(
      await expectError(
        db(),
        "insert into public.focus_sessions (user_id, task_id, planned_seconds) values ($1, $2, 60)",
        [b, task],
      ),
    ).toMatch(/row-level security/);
  });

  it("focus timer saves (insert or update by id): A can save twice, B can't overwrite A's session", async () => {
    const { a, b, task } = await setup();
    const upsert = `insert into public.focus_sessions (id, user_id, task_id, planned_seconds, focused_seconds)
      values ($1, $2, $3, 1500, $4)
      on conflict (id) do update set focused_seconds = excluded.focused_seconds, user_id = excluded.user_id`;
    const id = "00000000-0000-4000-8000-00000000f0c5";
    await asUser(db(), a);
    await db().query(upsert, [id, a, task, 0]);
    await db().query(upsert, [id, a, task, 600]);

    await asUser(db(), b);
    expect(await expectError(db(), upsert, [id, b, null, 1])).toMatch(/row-level security/);

    await asAdmin(db());
    const { rows } = await db().query("select user_id, focused_seconds from public.focus_sessions where id = $1", [id]);
    expect(rows).toEqual([{ user_id: a, focused_seconds: 600 }]);
  });

  it("B can't file a task under A's category", async () => {
    const { a, b } = await setup();
    await asAdmin(db());
    const cat = await db().query("select id from public.categories where user_id = $1 limit 1", [a]);
    await asUser(db(), b);
    expect(
      await expectError(
        db(),
        "insert into public.tasks (user_id, category_id, title, start_at, end_at) values ($1, $2, 'x', now(), now() + interval '1 hour')",
        [b, cat.rows[0].id],
      ),
    ).toMatch(/foreign key/);
  });

  it("users can't change protected profile fields", async () => {
    const { a } = await setup();
    await asUser(db(), a);
    expect(await expectError(db(), "update public.profiles set best_streak = 999")).toMatch(/permission denied/);
    const ok = await db().query("update public.profiles set name = 'New name'");
    expect(ok.rowCount).toBe(1);
  });

  it("signed-out visitors can't read any table", async () => {
    await setup();
    await asAnon(db());
    for (const table of ["profiles", "tasks", "task_steps", "focus_sessions", "categories"]) {
      expect(await expectError(db(), `select * from public.${table}`), table).toMatch(/permission denied/);
    }
  });

  it("the app can't empty a table, whoever's rows are in it", async () => {
    await asAdmin(db());
    const { rows } = await db().query(
      `select table_name, grantee, privilege_type from information_schema.role_table_grants
       where table_schema = 'public' and grantee in ('anon', 'authenticated')
         and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')`,
    );
    expect(rows).toEqual([]);
  });

  it("the app can't read the scheduler's reminder_log", async () => {
    const { a } = await setup();
    await asUser(db(), a);
    expect(await expectError(db(), "select * from public.reminder_log")).toMatch(/permission denied/);
  });
});
