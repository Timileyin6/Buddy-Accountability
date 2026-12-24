/**
 * Helpers for the database tests. Every test runs inside a transaction that is rolled back,
 * so the test users and tasks never stay in the database.
 *
 * To act as a signed-in user, a test switches to the `authenticated` role and sets the same
 * JWT claims Supabase sets for a real request, so RLS and auth.uid() behave exactly as they do
 * for the app.
 */
import { randomUUID } from "node:crypto";
import { config } from "dotenv";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

config({ path: ".env.local", quiet: true });

export type Db = pg.Client;

/** One connection per test file; each test gets its own transaction on it. */
export function connectDb(): () => Db {
  let client: pg.Client;

  beforeAll(async () => {
    const url = process.env.SUPABASE_DB_URL;
    if (!url) throw new Error("SUPABASE_DB_URL is missing from .env.local");
    client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
    await client.connect();
  });
  afterAll(async () => {
    await client?.end();
  });
  beforeEach(async () => {
    await client.query("begin");
  });
  afterEach(async () => {
    await client.query("rollback");
  });

  return () => client;
}

/** Creates an auth user (the sign-up trigger then creates their profile and categories). */
export async function createUser(
  db: Db,
  opts: { name?: string; timezone?: string } = {},
): Promise<string> {
  await asAdmin(db);
  const id = randomUUID();
  await db.query(
    "insert into auth.users (id, email, raw_user_meta_data, aud, role) values ($1, $2, $3, 'authenticated', 'authenticated')",
    [id, `test-${id}@example.com`, { name: opts.name ?? "Test", timezone: opts.timezone }],
  );
  return id;
}

/** Act as a signed-in user for the next queries. */
export async function asUser(db: Db, userId: string) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify({ sub: userId, role: "authenticated" }),
  ]);
  await db.query("set local role authenticated");
}

/** Act as a signed-out visitor. */
export async function asAnon(db: Db) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ role: "anon" })]);
  await db.query("set local role anon");
}

/** Back to the database owner (no RLS), for setting up test data. */
export async function asAdmin(db: Db) {
  await db.query("reset role");
  await db.query("select set_config('request.jwt.claims', '', true)");
}

export type NewTask = {
  title?: string;
  start: string; // ISO time with offset, e.g. 2027-01-04T09:00:00+01:00
  end: string;
  repeat_freq?: "none" | "daily" | "weekdays" | "weekly" | "monthly";
  repeat_interval?: number;
  repeat_days?: number[];
  repeat_until?: string;
  is_private?: boolean;
  notes?: string;
};

/** Inserts a task as its owner (so RLS is exercised) and returns its id. */
export async function createTask(db: Db, userId: string, t: NewTask): Promise<string> {
  await asUser(db, userId);
  const { rows } = await db.query(
    `insert into public.tasks
       (user_id, category_id, title, notes, start_at, end_at, repeat_freq, repeat_interval,
        repeat_days, repeat_until, is_private)
     values ($1, (select id from public.categories where user_id = $1 order by position limit 1),
             $2, $3, $4, $5, $6, $7, $8, $9, $10)
     returning id`,
    [
      userId,
      t.title ?? "Task",
      t.notes ?? "",
      t.start,
      t.end,
      t.repeat_freq ?? "none",
      t.repeat_interval ?? 1,
      t.repeat_days ?? null,
      t.repeat_until ?? null,
      t.is_private ?? false,
    ],
  );
  return rows[0].id;
}

/** Runs a query that should fail; resolves with the error message. */
export async function expectError(db: Db, sql: string, params: unknown[] = []): Promise<string> {
  await db.query("savepoint expect_error");
  try {
    await db.query(sql, params);
  } catch (e) {
    await db.query("rollback to savepoint expect_error");
    return (e as Error).message;
  }
  await db.query("release savepoint expect_error");
  throw new Error(`Expected this query to fail, but it worked: ${sql}`);
}
