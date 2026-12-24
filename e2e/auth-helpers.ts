/**
 * Sign-in helpers for the end-to-end tests. Creating and deleting test accounts lives in
 * test-users.mjs (shared with `npm run screens`).
 */
import type { Page } from "@playwright/test";
import { api, deleteTestUser, PASSWORD } from "./test-users.mjs";

export { api, today } from "./test-users.mjs";

export {
  createPartner,
  createSeededUser,
  createTestUser,
  deleteTestUser,
  DESIGN_NOW,
  newEmail,
  PASSWORD,
  realEmailConfigured,
} from "./test-users.mjs";

export const STATE_FILE = "test-results/.auth/user.json";
export const STATE_USER_FILE = "test-results/.auth/user-id.txt";

async function profileByEmail(email: string) {
  const rows: { id: string; onboarded_at: string | null }[] = await api(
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

