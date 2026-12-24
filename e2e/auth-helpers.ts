/**
 * Test users for the end-to-end tests. Uses the SECRET key from .env.local (test code only,
 * never the app) to create and delete users directly, so tests don't depend on email.
 * Plain fetch calls to Supabase's API: supabase-js needs a WebSocket, which Node 20 lacks.
 */
import { randomBytes } from "node:crypto";
import { config } from "dotenv";
import type { Page } from "@playwright/test";

config({ path: ".env.local", quiet: true });

export const STATE_FILE = "test-results/.auth/user.json";
export const STATE_USER_FILE = "test-results/.auth/user-id.txt";
export const PASSWORD = "buddy-e2e-Pass1";

async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be in .env.local");
  const res = await fetch(url + path, {
    method: init.method ?? "GET",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${path} failed: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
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

/** A ready-to-use account (email already confirmed). `onboarded` = Welcome already finished. */
export async function createTestUser({ onboarded }: { onboarded: boolean }) {
  const email = newEmail();
  const user = await api<{ id: string }>("/auth/v1/admin/users", {
    method: "POST",
    body: { email, password: PASSWORD, email_confirm: true, user_metadata: { name: "Tester" } },
  });
  if (onboarded) {
    await api(`/rest/v1/profiles?id=eq.${user.id}`, {
      method: "PATCH",
      body: { onboarded_at: new Date().toISOString() },
    });
  }
  return { id: user.id, email };
}

export async function deleteTestUser(id: string) {
  await api(`/auth/v1/admin/users/${id}`, { method: "DELETE" });
}

async function profileByEmail(email: string) {
  const rows = await api<{ id: string; onboarded_at: string | null }[]>(
    `/rest/v1/profiles?select=id,onboarded_at&email=eq.${encodeURIComponent(email)}`,
  );
  return rows[0];
}

/** Deletes the account made by signing up in the browser (found through its profile). */
export async function deleteTestUserByEmail(email: string) {
  const p = await profileByEmail(email);
  if (p) await deleteTestUser(p.id);
}

export async function onboardedAt(email: string) {
  return (await profileByEmail(email))?.onboarded_at ?? null;
}

/** Fills in and sends the Sign in form. */
export async function signInWithForm(page: Page, email: string, password = PASSWORD) {
  await field(page, "Email").fill(email);
  await field(page, "Password").fill(password);
  await page.locator("form#auth ~ button[type=submit]").filter({ visible: true }).click();
}

/**
 * A visible input by its label. Next keeps the previous page hidden in the background after a
 * navigation, so a plain getByLabel can match the hidden copy too.
 */
export const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

/** The visible form message (Next also has a hidden "alert" for announcing page changes). */
export const formAlert = (page: Page) =>
  page.getByRole("alert").filter({ visible: true }).and(page.locator(":not(#__next-route-announcer__)"));
