import { describe, expect, it } from "vitest";
import { asUser, createTask, createUser, type NewTask, connectDb } from "./helpers";

const db = connectDb();

type Occ = { date: string; local: string; status: string };

/**
 * Creates one task for a fresh user in `tz` and returns its occurrences between two local
 * dates (from inclusive, to exclusive), shown as local "YYYY-MM-DD HH:MM" start times.
 */
async function occurrences(
  tz: string,
  task: NewTask,
  from: string,
  to: string,
  exceptions: { date: string; status?: string; moved?: [string, string] }[] = [],
): Promise<Occ[]> {
  const user = await createUser(db(), { timezone: tz });
  const id = await createTask(db(), user, task);
  await asUser(db(), user);
  for (const e of exceptions) {
    await db().query(
      "insert into public.task_exceptions (task_id, occurrence_date, status, moved_start, moved_end) values ($1, $2, $3, $4, $5)",
      [id, e.date, e.status ?? "todo", e.moved?.[0] ?? null, e.moved?.[1] ?? null],
    );
  }
  const { rows } = await db().query(
    `select to_char(occurrence_date, 'YYYY-MM-DD') as date,
            to_char(start_at at time zone $4, 'YYYY-MM-DD HH24:MI') as local,
            status
       from public.expand_tasks($1, ($2::timestamp at time zone $4), ($3::timestamp at time zone $4))`,
    [user, from, to, tz],
  );
  return rows;
}

const dates = (rows: Occ[]) => rows.map((r) => r.date);

describe("expand_tasks", () => {
  it("a one-off task appears once, with its own status", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-06T09:00:00+01:00", end: "2027-01-06T10:00:00+01:00" },
      "2027-01-01",
      "2027-02-01",
    );
    expect(rows).toEqual([{ date: "2027-01-06", local: "2027-01-06 09:00", status: "todo" }]);
  });

  it("includes a task that started before the range but is still running", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-05T23:00:00+01:00", end: "2027-01-06T01:00:00+01:00" },
      "2027-01-06",
      "2027-01-07",
    );
    expect(dates(rows)).toEqual(["2027-01-05"]);
  });

  it("weekdays: Monday to Friday only", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "weekdays" },
      "2027-01-04",
      "2027-01-18",
    );
    expect(dates(rows)).toEqual([
      "2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08",
      "2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15",
    ]);
    expect(rows.every((r) => r.local.endsWith("09:00"))).toBe(true);
  });

  it("weekly on Monday and Wednesday", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T18:00:00+01:00", end: "2027-01-04T19:00:00+01:00", repeat_freq: "weekly", repeat_days: [1, 3] },
      "2027-01-01",
      "2027-01-18",
    );
    expect(dates(rows)).toEqual(["2027-01-04", "2027-01-06", "2027-01-11", "2027-01-13"]);
  });

  it("every 2 weeks on Monday and Wednesday", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T18:00:00+01:00", end: "2027-01-04T19:00:00+01:00", repeat_freq: "weekly", repeat_days: [1, 3], repeat_interval: 2 },
      "2027-01-01",
      "2027-01-25",
    );
    expect(dates(rows)).toEqual(["2027-01-04", "2027-01-06", "2027-01-18", "2027-01-20"]);
  });

  it("monthly on the 31st falls on the last day of shorter months", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-31T10:00:00+01:00", end: "2027-01-31T11:00:00+01:00", repeat_freq: "monthly" },
      "2027-01-01",
      "2027-07-01",
    );
    expect(dates(rows)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30", "2027-05-31", "2027-06-30"]);
  });

  it("monthly on the 31st uses 29 February in a leap year", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2028-01-31T10:00:00+01:00", end: "2028-01-31T11:00:00+01:00", repeat_freq: "monthly" },
      "2028-02-01",
      "2028-03-01",
    );
    expect(dates(rows)).toEqual(["2028-02-29"]);
  });

  it("monthly on the 15th, every 2 months", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-15T10:00:00+01:00", end: "2027-01-15T11:00:00+01:00", repeat_freq: "monthly", repeat_interval: 2 },
      "2027-01-01",
      "2027-08-01",
    );
    expect(dates(rows)).toEqual(["2027-01-15", "2027-03-15", "2027-05-15", "2027-07-15"]);
  });

  it("stops at the end date (repeat_until is the last day)", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "daily", repeat_until: "2027-01-07" },
      "2027-01-01",
      "2027-02-01",
    );
    expect(dates(rows)).toEqual(["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"]);
  });

  it("every 3 days", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "daily", repeat_interval: 3 },
      "2027-01-01",
      "2027-01-15",
    );
    expect(dates(rows)).toEqual(["2027-01-04", "2027-01-07", "2027-01-10", "2027-01-13"]);
  });

  it("keeps 9 AM local time across a clock change", async () => {
    // UK clocks go forward on Sunday 28 March 2027
    const user = await createUser(db(), { timezone: "Europe/London" });
    await createTask(db(), user, {
      start: "2027-03-26T09:00:00+00:00",
      end: "2027-03-26T10:00:00+00:00",
      repeat_freq: "daily",
    });
    await asUser(db(), user);
    const { rows } = await db().query(
      `select to_char(start_at at time zone 'Europe/London', 'YYYY-MM-DD HH24:MI') as local,
              to_char(start_at at time zone 'UTC', 'HH24:MI') as utc,
              extract(epoch from end_at - start_at) / 60 as minutes
         from public.expand_tasks($1, '2027-03-26T00:00:00Z', '2027-03-31T00:00:00Z')`,
      [user],
    );
    expect(rows.map((r) => r.local)).toEqual([
      "2027-03-26 09:00", "2027-03-27 09:00", "2027-03-28 09:00", "2027-03-29 09:00", "2027-03-30 09:00",
    ]);
    expect(rows.map((r) => r.utc)).toEqual(["09:00", "09:00", "08:00", "08:00", "08:00"]);
    expect(rows.every((r) => Number(r.minutes) === 60)).toBe(true);
  });

  it("leaves out a skipped occurrence", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "daily" },
      "2027-01-04",
      "2027-01-08",
      [{ date: "2027-01-05", status: "skipped" }],
    );
    expect(dates(rows)).toEqual(["2027-01-04", "2027-01-06", "2027-01-07"]);
  });

  it("marks a done occurrence as done and leaves the others to do", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "daily" },
      "2027-01-04",
      "2027-01-07",
      [{ date: "2027-01-05", status: "done" }],
    );
    expect(rows.map((r) => r.status)).toEqual(["todo", "done", "todo"]);
  });

  it("shows a moved occurrence once, at its new time", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "daily" },
      "2027-01-04",
      "2027-01-08",
      [{ date: "2027-01-06", moved: ["2027-01-06T14:00:00+01:00", "2027-01-06T15:30:00+01:00"] }],
    );
    expect(rows.map((r) => r.local)).toEqual([
      "2027-01-04 09:00", "2027-01-05 09:00", "2027-01-06 14:00", "2027-01-07 09:00",
    ]);
    expect(rows[2].date).toBe("2027-01-06");
  });

  it("finds an occurrence moved into the range from a date outside it", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "weekly", repeat_days: [1] },
      "2027-01-08",
      "2027-01-09",
      // Monday 4 Jan's occurrence moved to Friday 8 Jan
      [{ date: "2027-01-04", moved: ["2027-01-08T15:00:00+01:00", "2027-01-08T16:00:00+01:00"] }],
    );
    expect(rows).toEqual([{ date: "2027-01-04", local: "2027-01-08 15:00", status: "todo" }]);
  });

  it("leaves out an occurrence moved away from the range", async () => {
    const rows = await occurrences(
      "Africa/Lagos",
      { start: "2027-01-04T09:00:00+01:00", end: "2027-01-04T10:00:00+01:00", repeat_freq: "daily" },
      "2027-01-06",
      "2027-01-07",
      [{ date: "2027-01-06", moved: ["2027-01-09T09:00:00+01:00", "2027-01-09T10:00:00+01:00"] }],
    );
    expect(rows).toEqual([]);
  });
});
