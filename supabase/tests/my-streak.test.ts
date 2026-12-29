import { expect, it } from "vitest";
import { asAdmin, asAnon, asUser, connectDb, createTask, createUser, expectError } from "./helpers";

const db = connectDb();
const streak = async () => (await db().query("select * from public.my_streak()")).rows;

it("gives only your own streak and best, and nothing signed out", async () => {
  const a = await createUser(db(), { timezone: "UTC" });
  const b = await createUser(db(), { timezone: "UTC" });
  for (const days of [0, 1, 2, 4]) {
    const d = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const id = await createTask(db(), a, { start: `${d}T00:00:00Z`, end: `${d}T00:30:00Z` });
    await db().query("update public.tasks set status = 'done' where id = $1", [id]);
  }
  await asUser(db(), a);
  expect(await streak()).toEqual([{ current: 3, best: 3 }]);
  await asAdmin(db());
  await db().query("update public.profiles set best_streak = 12 where id = $1", [a]);
  await asUser(db(), a);
  expect(await streak()).toEqual([{ current: 3, best: 12 }]);
  await asUser(db(), b);
  expect(await streak()).toEqual([{ current: 0, best: 0 }]);
  await asAnon(db());
  expect(await expectError(db(), "select * from public.my_streak()")).toMatch(/permission denied/);
});
