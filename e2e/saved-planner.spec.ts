import type { Page } from "@playwright/test";
import { api } from "./auth-helpers";
import { expect, saved, test } from "./fixtures";

// The planner remembered on this device: shown at once, replaced by the real one, gone after sign-out.

const KEY = "buddy-planner";
const kept = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);
const seen = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true }).first();

test.use({ seeded: true });

/** Holds back (or breaks) every answer from the database until `release` is called. */
async function hold(page: Page) {
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route(/\/(rest|auth)\/v1\//, async (r) => {
    await held;
    await r.continue();
  });
  return () => release();
}

test("opens with your tasks before the database answers, then shows what changed elsewhere", async ({ page, seededUser }) => {
  await expect(seen(page, "Gym")).toBeVisible();
  await expect.poll(() => kept(page)).toContain("Gym");
  await api(`/rest/v1/tasks?id=eq.${seededUser!.ids.Gym}`, { method: "PATCH", body: { title: "Swimming" } });

  const release = await hold(page);
  await page.reload();
  await expect(seen(page, "Gym")).toBeVisible(); // nothing has answered yet
  release();
  await expect(seen(page, "Swimming")).toBeVisible();
  await expect.poll(() => kept(page)).toContain("Swimming");
});

test("a change made before the database answers is saved and stays", async ({ page, seededUser }) => {
  await expect.poll(() => kept(page)).toContain("Gym");
  const release = await hold(page);
  await page.reload();
  await expect(seen(page, "Literature review")).toBeVisible();
  await page.getByRole("button", { name: "Mark as done", exact: true }).filter({ visible: true }).first().click();
  release();
  await saved(page);
  const rows = await api<{ status: string }[]>(
    `/rest/v1/task_exceptions?select=status&task_id=eq.${seededUser!.ids["Literature review"]}&occurrence_date=eq.2026-12-14`,
  );
  expect(rows).toEqual([{ status: "done" }]);
});

test("a newer task opened from a link isn't called missing", async ({ page, seededUser }) => {
  await expect.poll(() => kept(page)).toContain("Gym");
  const [task] = await api<{ id: string }[]>("/rest/v1/tasks?select=id", {
    method: "POST",
    body: { user_id: seededUser!.id, title: "Dentist", start_at: "2026-12-15T09:00:00Z", end_at: "2026-12-15T10:00:00Z" },
    prefer: "return=representation",
  });
  const release = await hold(page);
  await page.goto(`/tasks/${task.id}_2026-12-15`);
  await expect(seen(page, "Loading…")).toHaveCount(1);
  await expect(page.getByText("This task isn't here any more")).toHaveCount(0);
  release();
  await expect(seen(page, "Dentist")).toBeVisible();
});

test("no connection: your tasks stay on screen, and it says so", async ({ page }) => {
  await expect.poll(() => kept(page)).toContain("Gym");
  await page.route(/\/(rest|auth)\/v1\//, (r) => r.abort());
  await page.reload();
  await expect(seen(page, "Gym")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /connection/i }).filter({ visible: true }).first()).toBeVisible({ timeout: 40_000 });
  await expect(seen(page, "Gym")).toBeVisible();
});

test("signing out leaves nothing on the device", async ({ page }) => {
  await expect.poll(() => kept(page)).toContain("Gym");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" }).filter({ visible: true }).first()).toBeVisible();
  const out = page.getByRole("button", { name: "Sign out" }).filter({ visible: true });
  if ((await out.count()) === 0) await page.goto("/profile");
  await out.first().click();
  await page.waitForURL(/\/sign-in/);
  expect(await kept(page)).toBeNull();
});
