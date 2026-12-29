import { expect, it } from "vitest";
import { asAdmin, asUser, connectDb, createTask, createUser } from "./helpers";

const db = connectDb();

/** Every public table with a column that points at a profile, straight from the database. */
async function rowsAbout(id: string): Promise<Record<string, number>> {
  const { rows } = await db().query(`
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass`);
  const out: Record<string, number> = {};
  for (const { tbl, col } of rows) {
    const r = await db().query(`select count(*)::int as n from ${tbl} where ${col} = $1`, [id]);
    if (r.rows[0].n > 0) out[`${tbl}.${col}`] = r.rows[0].n;
  }
  return out;
}

async function pair(a: string, b: string) {
  await asUser(db(), a);
  const code = (await db().query("select * from public.get_my_invite()")).rows[0];
  await asUser(db(), b);
  await db().query("select public.accept_invite($1, 'full')", [Object.values(code)[0]]);
}

it("the profile's email follows the sign-in email", async () => {
  const id = await createUser(db());
  await db().query("update auth.users set email = $2 where id = $1", [id, `new-${id}@example.com`]);
  const { rows } = await db().query("select email from public.profiles where id = $1", [id]);
  expect(rows).toEqual([{ email: `new-${id}@example.com` }]);
});

it("deleting an account removes everything about that person and leaves their partner's data", async () => {
  const gone = await createUser(db(), { name: "Tolu", timezone: "UTC" });
  const stays = await createUser(db(), { name: "Ada", timezone: "UTC" });
  await pair(stays, gone);
  const span = { start: "2027-01-04T09:00:00Z", end: "2027-01-04T10:00:00Z" };
  const hers = await createTask(db(), gone, { title: "Secret", ...span });
  const mine = await createTask(db(), stays, { title: "Essay", ...span });
  await asUser(db(), gone);
  await db().query("insert into public.task_steps (task_id, label) values ($1, 'Step')", [hers]);
  await db().query("insert into public.focus_sessions (user_id, task_id, planned_seconds) values ($1, $2, 60)", [gone, hers]);
  await db().query("select public.send_reaction($1, 'cheer', $2)", [stays, mine]);
  await db().query("select public.send_reaction($1, 'nudge')", [stays]);
  await db().query("select public.set_shared_goal($1, 'Read', 3)", [stays]);
  await db().query("select public.bump_shared_goal($1, 1)", [stays]);

  await asAdmin(db());
  await db().query("select public.save_ai_reply($1, 'hello', 'hi')", [gone]);
  await db().query("select public.take_ai_message($1, 10)", [gone]);
  const staysBefore = await db().query("select text from (select payload ->> 'text' as text from public.notifications where user_id = $1) t", [stays]);
  expect(staysBefore.rows.some((r) => r.text.includes("Tolu"))).toBe(true);
  expect(Object.keys(await rowsAbout(gone)).length).toBeGreaterThan(5);

  await db().query("delete from auth.users where id = $1", [gone]);

  expect(await rowsAbout(gone)).toEqual({});
  const steps = await db().query("select 1 from public.task_steps where task_id = $1", [hers]);
  expect(steps.rows).toEqual([]);

  const kept = await db().query("select title from public.tasks where user_id = $1", [stays]);
  expect(kept.rows).toEqual([{ title: "Essay" }]);
  const notes = await db().query("select payload from public.notifications where user_id = $1", [stays]);
  expect(notes.rows).toHaveLength(3);
  expect(JSON.stringify(notes.rows)).not.toMatch(new RegExp(`Tolu|${gone}`));
  expect(notes.rows.map((r) => r.payload.text).sort()).toEqual([
    "Someone accepted your invite. You are now accountability partners.",
    "Someone cheered you on for finishing Essay.",
    "Someone nudged you.",
  ]);
});
