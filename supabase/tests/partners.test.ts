import { describe, expect, it } from "vitest";
import { asAdmin, asUser, createTask, createUser, type Db, connectDb } from "./helpers";

const db = connectDb();

/** A (Lagos) has three tasks on Mon 4 Jan 2027, one of them private. B is A's partner, C is not. */
async function setup(level: "full" | "busy" | null, profileDefault: "full" | "busy" = "full") {
  const a = await createUser(db(), { name: "A", timezone: "Africa/Lagos" });
  const b = await createUser(db(), { name: "B", timezone: "Europe/London" });
  const c = await createUser(db(), { name: "C" });

  await createTask(db(), a, { title: "Thesis writing", start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T11:00:00+01:00" });
  await createTask(db(), a, { title: "Doctor visit", start: "2027-01-04T13:00:00+01:00", end: "2027-01-04T14:00:00+01:00", is_private: true });
  await createTask(db(), a, { title: "Gym", start: "2027-01-05T07:00:00+01:00", end: "2027-01-05T08:00:00+01:00", repeat_freq: "daily" });

  await asAdmin(db());
  await db().query("update public.profiles set share_level = $2 where id = $1", [a, profileDefault]);
  const [lo, hi] = [a, b].sort();
  const p = await db().query("insert into public.partnerships (user_a, user_b) values ($1, $2) returning id", [lo, hi]);
  if (level) {
    await db().query(
      "insert into public.partnership_settings (partnership_id, user_id, share_level) values ($1, $2, $3)",
      [p.rows[0].id, a, level],
    );
  }
  return { a, b, c };
}

async function partnerWeek(d: Db, viewer: string, partner: string) {
  await asUser(d, viewer);
  const { rows } = await d.query("select * from public.get_partner_week($1, '2027-01-04')", [partner]);
  return rows;
}

describe("partner views", () => {
  it("'full' shows task names but never private tasks", async () => {
    const { a, b } = await setup("full");
    const rows = await partnerWeek(db(), b, a);
    const titles = rows.map((r) => r.title);
    expect(titles).toContain("Thesis writing");
    expect(titles).toContain("Gym");
    expect(titles).not.toContain("Doctor visit");
    expect(rows.filter((r) => r.title === "Gym")).toHaveLength(6); // Tue–Sun
    expect(rows[0].color).toBe("#4F7CFF");
  });

  it("'busy' only ever shows 'Busy', with no name, category, id or status", async () => {
    const { a, b } = await setup("busy");
    const rows = await partnerWeek(db(), b, a);
    expect(rows.length).toBe(7); // Thesis + 6 × Gym; the private task is left out
    for (const r of rows) {
      expect(r.title).toBe("Busy");
      expect(r.category_name).toBeNull();
      expect(r.color).toBeNull();
      expect(r.task_id).toBeNull();
      expect(r.status).toBeNull();
    }
    expect(JSON.stringify(rows)).not.toMatch(/Thesis|Gym|Doctor/);
  });

  it("uses the partner's profile default when there is no per-partner setting", async () => {
    const { a, b } = await setup(null, "busy");
    const rows = await partnerWeek(db(), b, a);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.title === "Busy")).toBe(true);
  });

  it("the per-partner setting wins over the profile default", async () => {
    const { a, b } = await setup("full", "busy");
    const rows = await partnerWeek(db(), b, a);
    expect(rows.map((r) => r.title)).toContain("Thesis writing");
  });

  it("get_partner_day uses the partner's own timezone for the day", async () => {
    const { a, b } = await setup("full");
    await asUser(db(), b);
    const { rows } = await db().query("select title from public.get_partner_day($1, '2027-01-04')", [a]);
    expect(rows.map((r) => r.title)).toEqual(["Thesis writing"]);
  });

  it("someone who isn't a partner gets nothing", async () => {
    const { a, c } = await setup("full");
    expect(await partnerWeek(db(), c, a)).toHaveLength(0);
    await asUser(db(), c);
    const day = await db().query("select * from public.get_partner_day($1, '2027-01-04')", [a]);
    expect(day.rows).toHaveLength(0);
  });

  it("a partner still can't read the tasks table directly", async () => {
    const { b } = await setup("full");
    await asUser(db(), b);
    const { rows } = await db().query("select * from public.tasks");
    expect(rows).toHaveLength(0);
  });

  it("the app can't call the inner partner function directly", async () => {
    const { a, b } = await setup("full");
    await asUser(db(), b);
    await db().query("savepoint s");
    await expect(
      db().query("select * from private.partner_tasks($1, '2027-01-04', '2027-01-11')", [a]),
    ).rejects.toThrow(/permission denied/);
    await db().query("rollback to savepoint s");
  });
});
