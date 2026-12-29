/**
 * Test accounts for the end-to-end tests and `npm run screens`. Uses the SECRET key from
 * .env.local (test code only, never the app) to create and delete users directly, so tests
 * don't depend on email. Plain fetch calls to Supabase's API: supabase-js needs a WebSocket,
 * which Node 20 lacks. Plain JavaScript so the screenshot script (Node, no TypeScript) can use it.
 */
import { randomBytes } from "node:crypto";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

export const PASSWORD = "buddy-e2e-Pass1";

/**
 * @template T
 * @param {string} path
 * @param {{ method?: string; body?: unknown; prefer?: string }} [init]
 * @returns {Promise<T>}
 */
export async function api(path, init = {}) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be in .env.local");
  const res = await fetch(url + path, {
    method: init.method ?? "GET",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} failed: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Supabase refuses sign-ups from reserved domains like example.com, so the sign-up tests use
 * E2E_EMAIL from .env.local (your own address) with a "+tag", e.g. you+buddy-e2e-3f9a@gmail.com.
 * Mail to those addresses can only ever reach you. Accounts made with the secret key don't need it.
 */
export const realEmailConfigured = Boolean(process.env.E2E_EMAIL?.includes("@"));

export function newEmail() {
  const tag = `buddy-e2e-${randomBytes(5).toString("hex")}`;
  const base = process.env.E2E_EMAIL;
  if (!base?.includes("@")) return `${tag}@example.com`;
  const [name, domain] = base.split("@");
  return `${name}+${tag}@${domain}`.toLowerCase();
}

/**
 * A ready-to-use account (email already confirmed). `onboarded` = Welcome already finished.
 * @param {{ onboarded: boolean; name?: string }} opts
 * @returns {Promise<{ id: string; email: string }>}
 */
export async function createTestUser({ onboarded, name = "Tester" }) {
  const email = newEmail();
  /** @type {{ id: string }} */
  const user = await api("/auth/v1/admin/users", {
    method: "POST",
    body: { email, password: PASSWORD, email_confirm: true, user_metadata: { name } },
  });
  if (onboarded) {
    await api(`/rest/v1/profiles?id=eq.${user.id}`, {
      method: "PATCH",
      body: { onboarded_at: new Date().toISOString() },
    });
  }
  return { id: user.id, email };
}

/** Already gone is fine: the delete account test removes its own user. @param {string} id */
export async function deleteTestUser(id) {
  await api(`/auth/v1/admin/users/${id}`, { method: "DELETE" }).catch((e) => {
    if (!String(e).includes("user_not_found")) throw e;
  });
}

/** The moment the designs show: Monday 14 December 2026, 12:55 PM (the browser clock in seeded tests). */
export const DESIGN_NOW = new Date(2026, 11, 14, 12, 55);

/** The design's Monday (Home, Calendar and Task details designs), in this computer's timezone. */
const DESIGN_DAY = [
  { title: "Morning planning", from: 8.5, to: 9, category: "Personal", done: true },
  { title: "Advisor meeting", from: 10, to: 11, category: "Work", done: true },
  {
    title: "Literature review",
    from: 12.5,
    to: 13.5,
    category: "Research",
    weekdays: true,
    notes: "Focus on papers about reliance calibration from 2023 onward. Save quotes to the shared folder.",
  },
  { title: "UPS class", from: 14, to: 15, category: "Classes" },
  { title: "Gym", from: 17, to: 18, category: "Health" },
  { title: "CFA reading", from: 19, to: 20.5, category: "Study" },
  { title: "Call home", from: 21, to: 21.5, category: "Personal" },
];
const LIT_STEPS = ["Pick 5 papers", "Skim abstracts", "Write a summary of each", "Note gaps for chapter 2"];

/** @param {number} h */
const onDesignDay = (h) => new Date(2026, 11, 14, Math.floor(h), Math.round((h % 1) * 60)).toISOString();

/**
 * A fresh account named Fiyin with the design's Monday of tasks (Literature review repeats on
 * weekdays, with 2 of 4 steps done). Its timezone is this computer's, like the test browser's.
 * @returns {Promise<{ id: string; email: string; ids: Record<string, string> }>} ids: task ids by title
 */
export async function createSeededUser() {
  const user = await createTestUser({ onboarded: true });
  await api(`/rest/v1/profiles?id=eq.${user.id}`, {
    method: "PATCH",
    body: { name: "Fiyin", timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  });
  /** @type {{ id: string; name: string }[]} */
  const categories = await api(`/rest/v1/categories?select=id,name&user_id=eq.${user.id}`);
  /** @param {string} name */
  const category = (name) => categories.find((c) => c.name === name)?.id;
  /** @type {{ id: string; title: string }[]} */
  const tasks = await api("/rest/v1/tasks?select=id,title", {
    method: "POST",
    prefer: "return=representation",
    body: DESIGN_DAY.map((t) => ({
      user_id: user.id,
      category_id: category(t.category),
      title: t.title,
      notes: t.notes ?? "",
      start_at: onDesignDay(t.from),
      end_at: onDesignDay(t.to),
      repeat_freq: t.weekdays ? "weekdays" : "none",
      reminder_minutes: 10,
      status: t.done ? "done" : "todo",
    })),
  });
  const ids = Object.fromEntries(tasks.map((t) => [t.title, t.id]));
  await api("/rest/v1/task_steps", {
    method: "POST",
    body: LIT_STEPS.map((label, i) => ({ task_id: ids["Literature review"], label, done: i < 2, position: i })),
  });
  await seedNotifications(user.id, ids.Gym);
  return { ...user, ids };
}

/**
 * The Notifications design's list, around the design's Monday (3 unread). The database writes
 * each sentence (payload.text) itself; ai_tip brings its own. Marked as already pushed.
 * @param {string} userId
 * @param {string} gymId
 */
async function seedNotifications(userId, gymId) {
  /** @param {number} day @param {number} h */
  const at = (day, h) => new Date(2026, 11, day, Math.floor(h), Math.round((h % 1) * 60)).toISOString();
  const rows = [
    { type: "reminder", created_at: at(14, 16 + 50 / 60), read: false,
      payload: { task_id: gymId, occurrence_date: "2026-12-14", title: "Gym", color: "#22B07D", start_at: at(14, 17) } },
    { type: "ai_tip", created_at: at(14, 13 + 5 / 60), read: false,
      payload: { text: "You have 2 free hours on Thursday morning. Want me to plan something?" } },
    { type: "cheer", created_at: at(14, 13 + 31 / 60), read: false,
      payload: { from_name: "Tolu", from_color: "#4F7CFF", task_title: "Literature review" } },
    { type: "nudge", created_at: at(14, 11 + 20 / 60), read: true,
      payload: { from_name: "Kemi", from_color: "#22B07D", task_title: "CFA reading" } },
    { type: "partner_joined", created_at: at(13, 18), read: true, payload: { partner_name: "Maya", partner_color: "#FF8A3D" } },
    { type: "streak", created_at: at(13, 20), read: true, payload: { days: 5 } },
    { type: "weekly_summary", created_at: at(13, 18 + 1 / 60), read: true, payload: { top_category: "Research" } },
  ];
  await api("/rest/v1/notifications", {
    method: "POST",
    body: rows.map(({ read, ...r }) => ({
      ...r,
      user_id: userId,
      read_at: read ? r.created_at : null,
      pushed_at: r.created_at,
    })),
  });
}

/**
 * Today's date at hour `h` (local time of this computer). Partners' weeks come from the
 * database's real clock, so their tasks are put on the real today, not the design's Monday.
 * @param {number} h
 * @param {number} [days] days from today
 */
export function today(h, days = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
  return d;
}

/**
 * @typedef {{ title: string; from: number; to: number; days?: number; done?: boolean; isPrivate?: boolean; category?: string }} PartnerTaskSpec
 */

/**
 * A partner account for `forUserId`, with tasks on the real today (and later days), already
 * partnered. `shares` is what the partner lets `forUserId` see; `sees` what `forUserId` lets
 * the partner see. Delete it with deleteTestUser (the partnership goes with it).
 * @param {string} forUserId
 * @param {{ name: string; color?: string; shares?: "full" | "busy"; sees?: "full" | "busy"; tasks?: PartnerTaskSpec[] }} opts
 * @returns {Promise<{ id: string; email: string; ids: Record<string, string> }>}
 */
export async function createPartner(forUserId, { name, color = "#4F7CFF", shares = "full", sees = "full", tasks = [] }) {
  const user = await createTestUser({ onboarded: true, name });
  await api(`/rest/v1/profiles?id=eq.${user.id}`, {
    method: "PATCH",
    body: { avatar_color: color, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
  });
  /** @type {{ id: string; name: string }[]} */
  const categories = await api(`/rest/v1/categories?select=id,name&user_id=eq.${user.id}`);
  /** @type {{ id: string; title: string }[]} */
  const rows = tasks.length
    ? await api("/rest/v1/tasks?select=id,title", {
        method: "POST",
        prefer: "return=representation",
        body: tasks.map((t) => ({
          user_id: user.id,
          category_id: categories.find((c) => c.name === (t.category ?? "Research"))?.id,
          title: t.title,
          start_at: today(t.from, t.days).toISOString(),
          end_at: today(t.to, t.days).toISOString(),
          is_private: t.isPrivate ?? false,
          status: t.done ? "done" : "todo",
          completed_at: t.done ? new Date().toISOString() : null,
        })),
      })
    : [];
  const [a, b] = [forUserId, user.id].sort();
  /** @type {{ id: string }[]} */
  const [pair] = await api("/rest/v1/partnerships?select=id", {
    method: "POST",
    prefer: "return=representation",
    body: { user_a: a, user_b: b },
  });
  await api("/rest/v1/partnership_settings", {
    method: "POST",
    body: [
      { partnership_id: pair.id, user_id: user.id, share_level: shares },
      { partnership_id: pair.id, user_id: forUserId, share_level: sees },
    ],
  });
  return { ...user, ids: Object.fromEntries(rows.map((r) => [r.title, r.id])) };
}
