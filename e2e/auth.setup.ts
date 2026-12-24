import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test as setup } from "@playwright/test";
import { STATE_FILE, STATE_USER_FILE, createTestUser, signInWithForm } from "./auth-helpers";

/** Signs in once as an onboarded test user; the screen tests reuse this session. */
setup("sign in as the screens test user", async ({ page }) => {
  const user = await createTestUser({ onboarded: true });
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_USER_FILE, user.id);

  await page.goto("/sign-in");
  await signInWithForm(page, user.email);
  await expect(page).toHaveURL(/\/$/);
  await page.context().storageState({ path: STATE_FILE });
});
