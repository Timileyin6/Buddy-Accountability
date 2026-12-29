import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Loading, "couldn't load" and empty states. The shared account has no tasks, partners or notifications.

/** Makes requests whose address contains `part` fail until the returned function is called. */
async function breakRequests(page: Page, part: string) {
  const match = (url: URL) => url.href.includes(part);
  await page.route(match, (r) => r.abort());
  return () => page.unroute(match);
}
const seen = (page: Page, text: string) => page.getByText(text).filter({ visible: true });
const tryAgain = (page: Page) => page.getByRole("button", { name: "Try again" }).filter({ visible: true }).first();

for (const part of ["/rest/v1/tasks", "/auth/v1/user"]) {
  test(`no connection (${part}): says so instead of an empty Home, and Try again works`, async ({ page }) => {
    const fix = await breakRequests(page, part);
    await page.goto("/");
    await expect(seen(page, "Loading…")).toHaveCount(1);
    await expect(seen(page, "Couldn't load your planner")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Your day is wide open")).toHaveCount(0);
    await fix();
    await tryAgain(page).click();
    await expect(seen(page, "Your day is wide open")).toBeVisible();
  });
}

test("Friends: couldn't load is not the same as no partners", async ({ page }) => {
  const fix = await breakRequests(page, "/rpc/get_partner_list");
  await page.goto("/friends");
  await expect(seen(page, "Couldn't load your friends")).toBeVisible();
  await expect(page.getByText("Plans stick better with a partner")).toHaveCount(0);
  await fix();
  await tryAgain(page).click();
  await expect(seen(page, "Plans stick better with a partner")).toBeVisible();
});

test("Notifications: couldn't load, then empty", async ({ page }) => {
  const fix = await breakRequests(page, "/rest/v1/notifications");
  await page.goto("/notifications");
  await expect(seen(page, "Couldn't load your notifications.")).toBeVisible();
  await fix();
  await tryAgain(page).click();
  await expect(seen(page, "You're all caught up")).toBeVisible();
});

test("Calendar: a month that couldn't be loaded says so, not \"Nothing planned\"", async ({ page }) => {
  await page.goto("/calendar?view=day");
  await expect(page.getByRole("group", { name: "Calendar view" }).filter({ visible: true })).toBeVisible();
  const fix = await breakRequests(page, "/rpc/expand_tasks");
  // Far enough ahead that its month isn't loaded yet.
  await page.getByRole("button", { name: "Year" }).filter({ visible: true }).click();
  await page.getByRole("button", { name: /^Next/ }).filter({ visible: true }).click();
  await page.getByRole("button", { name: /November/ }).filter({ visible: true }).click();
  await expect(seen(page, "Couldn't load your tasks for these days.")).toBeVisible();
  await expect(page.getByText("Nothing planned. Enjoy the free time.").filter({ visible: true })).toHaveCount(0);
  await fix();
  await tryAgain(page).click();
  await expect(seen(page, "Couldn't load your tasks for these days.")).toHaveCount(0);
});

test("an address that isn't a page has a way back Home", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page).toHaveURL(/\/$/);
});
