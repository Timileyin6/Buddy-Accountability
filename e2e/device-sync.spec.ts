import type { Page } from "@playwright/test";
import { api } from "./auth-helpers";
import { expect, test } from "./fixtures";

// A change made on another device shows here without reloading the page.

const seen = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true }).first();

test.use({ seeded: true });

test("coming back to the app shows what changed on another device", async ({ page, seededUser }) => {
  await expect(seen(page, "Gym")).toBeVisible();
  // As on a phone in the background: no live updates arrive.
  await page.context().setOffline(true);
  await api(`/rest/v1/tasks?id=eq.${seededUser!.ids.Gym}`, { method: "PATCH", body: { title: "Swimming" } });
  await expect(seen(page, "Gym")).toBeVisible();
  await page.context().setOffline(false);
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.clock.runFor(1000);
  await expect(seen(page, "Swimming")).toBeVisible();
});

test("coming back without a connection keeps your tasks and shows no error", async ({ page }) => {
  await expect(seen(page, "Gym")).toBeVisible();
  let asked = 0;
  await page.route(/\/(rest|auth)\/v1\//, (r) => {
    asked += 1;
    return r.abort();
  });
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await page.clock.runFor(1000);
  await expect.poll(() => asked).toBeGreaterThan(0);
  await page.clock.runFor(20_000);
  await expect(seen(page, "Gym")).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: /connection/i }).filter({ visible: true })).toHaveCount(0);
});

test("a change on another device shows by itself while the app is open", async ({ page, seededUser }) => {
  const joined = page.waitForEvent("websocket").then((ws) =>
    ws.waitForEvent("framereceived", {
      predicate: (f) => String(f.payload).includes(`user:${seededUser!.id}`) && String(f.payload).includes('"ok"'),
    }),
  );
  await page.reload();
  await joined;
  await expect(seen(page, "Gym")).toBeVisible();
  await api(`/rest/v1/tasks?id=eq.${seededUser!.ids.Gym}`, { method: "PATCH", body: { title: "Swimming" } });
  await expect(seen(page, "Swimming")).toBeVisible();
});
