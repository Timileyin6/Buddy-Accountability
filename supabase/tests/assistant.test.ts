import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { asAdmin, asUser, connectDb, createTask, createUser, expectError, type Db } from "./helpers";

const db = connectDb();

/** Act as the app's server code. */
async function asServer(d: Db) {
  await asAdmin(d);
  await d.query("set local role service_role");
}

const T = (h: number, day = 5) => `2027-01-0${day}T${String(h).padStart(2, "0")}:00:00+00:00`;
type Change = Record<string, unknown>;
const add = (p: Change = {}): Change => ({
  type: "add", task_id: randomUUID(), occurrence_date: null, repeating: false, from_start: null, from_end: null,
  start_at: T(9), end_at: T(10), title: "Essay", category_id: null, ...p,
});
const move = (taskId: string, p: Change = {}): Change => ({
  type: "move", task_id: taskId, occurrence_date: "2027-01-05", repeating: false, from_start: T(17), from_end: T(18),
  start_at: T(12), end_at: T(13), title: "Gym", category_id: null, ...p,
});

async function propose(user: string, changes: Change[]): Promise<string> {
  await asServer(db());
  const { rows } = await db().query("select * from public.save_ai_reply($1, 'Plan it', 'Here''s a plan:', $2)", [user, JSON.stringify(changes)]);
  return rows[0].proposal_id;
}
async function call(fn: "keep_ai_proposal" | "undo_ai_proposal", user: string, id: string) {
  await asServer(db());
  return (await db().query(`select public.${fn}($1, $2) as r`, [user, id])).rows[0].r;
}
const keep = (user: string, id: string) => call("keep_ai_proposal", user, id);
const undo = (user: string, id: string) => call("undo_ai_proposal", user, id);

/** "Gym 17-18" for each of the user's tasks from 5 to 7 January. */
async function calendar(user: string): Promise<string[]> {
  await asUser(db(), user);
  const { rows } = await db().query(
    `select t.title || ' ' || to_char(o.start_at at time zone 'UTC', 'DD HH24') || '-' || to_char(o.end_at at time zone 'UTC', 'HH24') as x
     from public.expand_tasks($1, '2027-01-05Z', '2027-01-08Z') o join public.tasks t on t.id = o.task_id order by o.start_at, 1`,
    [user],
  );
  return rows.map((r) => r.x);
}
const newUser = () => createUser(db(), { timezone: "UTC" });
const gymFor = (user: string, p = {}) => createTask(db(), user, { title: "Gym", start: T(17), end: T(18), ...p });

describe("Keep and Undo", () => {
  it("Keep applies the plan; Undo puts the calendar back exactly", async () => {
    const u = await newUser();
    const gym = await gymFor(u);
    const id = await propose(u, [add(), move(gym)]);
    expect(await calendar(u)).toEqual(["Gym 05 17-18"]); // proposing changes nothing
    expect(await keep(u, id)).toBe("kept");
    expect(await calendar(u)).toEqual(["Essay 05 09-10", "Gym 05 12-13"]);
    expect(await undo(u, id)).toBe(0);
    expect(await calendar(u)).toEqual(["Gym 05 17-18"]);
    expect(await undo(u, id)).toBe(-1);
    expect(await keep(u, id)).toBe("decided");
  });

  it("moves and restores only one day of a repeating task", async () => {
    const u = await newUser();
    const gym = await gymFor(u, { repeat_freq: "daily" });
    const before = ["Gym 05 17-18", "Gym 06 17-18", "Gym 07 17-18"];
    const id = await propose(u, [move(gym, { repeating: true, occurrence_date: "2027-01-06", from_start: T(17, 6), from_end: T(18, 6), start_at: T(8, 6), end_at: T(9, 6) })]);
    expect(await keep(u, id)).toBe("kept");
    expect(await calendar(u)).toEqual(["Gym 05 17-18", "Gym 06 08-09", "Gym 07 17-18"]);
    expect(await undo(u, id)).toBe(0);
    expect(await calendar(u)).toEqual(before);
  });

  it("puts a day the user had already moved back to the user's time", async () => {
    const u = await newUser();
    const gym = await gymFor(u, { repeat_freq: "daily", repeat_until: "2027-01-05" });
    await db().query("insert into public.task_exceptions (task_id, occurrence_date, moved_start, moved_end) values ($1, '2027-01-05', $2, $3)", [gym, T(15), T(16)]);
    const id = await propose(u, [move(gym, { repeating: true, from_start: T(15), from_end: T(16) })]);
    expect(await keep(u, id)).toBe("kept");
    expect(await undo(u, id)).toBe(0);
    expect(await calendar(u)).toEqual(["Gym 05 15-16"]);
  });

  it("Undo leaves tasks the user changed since alone, and undoes the rest", async () => {
    const u = await newUser();
    const gym = await gymFor(u);
    const [one, two] = [add(), add({ title: "Read", start_at: T(10), end_at: T(11) })];
    const id = await propose(u, [one, two, move(gym)]);
    await keep(u, id);
    await asUser(db(), u);
    await db().query("update public.tasks set notes = 'chapter 2' where id = $1", [one.task_id]);
    await db().query("update public.tasks set start_at = $2, end_at = $3 where id = $1", [gym, T(19), T(20)]);
    expect(await undo(u, id)).toBe(2);
    expect(await calendar(u)).toEqual(["Essay 05 09-10", "Gym 05 19-20"]);
  });

  it("a task the user deleted counts as undone", async () => {
    const u = await newUser();
    const one = add();
    const id = await propose(u, [one]);
    await keep(u, id);
    await asUser(db(), u);
    await db().query("delete from public.tasks where id = $1", [one.task_id]);
    expect(await undo(u, id)).toBe(0);
  });

  it("Keep changes nothing at all when one task has moved since", async () => {
    const u = await newUser();
    const gym = await gymFor(u);
    const id = await propose(u, [add(), move(gym)]);
    await asUser(db(), u);
    await db().query("update public.tasks set end_at = $2 where id = $1", [gym, T(19)]);
    expect(await keep(u, id)).toBe("changed");
    expect(await calendar(u)).toEqual(["Gym 05 17-19"]);
  });

  it("can't reach another person's plan or tasks", async () => {
    const [a, b] = [await newUser(), await newUser()];
    const gym = await gymFor(a);
    const id = await propose(a, [add()]);
    expect(await keep(b, id)).toBe("decided");
    expect(await undo(b, id)).toBe(-1);
    expect(await keep(b, await propose(b, [move(gym)]))).toBe("changed");
    expect(await calendar(a)).toEqual(["Gym 05 17-18"]);
  });
});

describe("chat and limits", () => {
  it("keeps one conversation, in order", async () => {
    const u = await newUser();
    await propose(u, [add()]);
    await propose(u, [add()]);
    await asUser(db(), u);
    expect((await db().query("select role from public.ai_messages order by created_at")).rows.map((r) => r.role)).toEqual(["user", "assistant", "user", "assistant"]);
    expect((await db().query("select 1 from public.ai_conversations")).rowCount).toBe(1);
  });

  it("stops at the daily limit; a message can be given back; deleting the chat doesn't reset it", async () => {
    const u = await newUser();
    await asServer(db());
    const take = async () => (await db().query("select public.take_ai_message($1, 2) as ok", [u])).rows[0].ok;
    expect([await take(), await take(), await take()]).toEqual([true, true, false]);
    await db().query("select public.return_ai_message($1)", [u]);
    expect([await take(), await take()]).toEqual([true, false]);
    await asUser(db(), u);
    await db().query("delete from public.ai_conversations");
    await asServer(db());
    expect(await take()).toBe(false);
  });

  it("the app can't call these functions or write plans itself", async () => {
    const u = await newUser();
    const id = await propose(u, [add()]);
    await asUser(db(), u);
    for (const sql of [
      `select public.keep_ai_proposal('${u}', '${id}')`,
      `select public.undo_ai_proposal('${u}', '${id}')`,
      `select public.take_ai_message('${u}', 99)`,
      `select public.return_ai_message('${u}')`,
      `select public.save_ai_reply('${u}', 'a', 'b', null)`,
      "select * from public.ai_usage",
      "update public.ai_proposals set changes = '[]'",
    ]) {
      expect(await expectError(db(), sql)).toContain("permission denied");
    }
  });
});
