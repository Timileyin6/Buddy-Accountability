import { expect, saved, test } from "./fixtures";

// Phase 11: real notifications (the design's list, seeded in the database for the test account).
test.use({ seeded: true });

const unread = (page: import("@playwright/test").Page) => page.getByText("Unread").filter({ visible: true });
const item = (page: import("@playwright/test").Page, text: string) => page.getByRole("listitem").filter({ hasText: text });

test("the bell shows a red dot until everything is read", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Notifications (unread)" }).first()).toBeVisible();

  await page.goto("/notifications");
  for (const text of [
    "Gym starts in 10 minutes.",
    "You have 2 free hours on Thursday morning. Want me to plan something?",
    "Tolu cheered you on for finishing Literature review.",
  ]) {
    await expect(item(page, text).getByText("Unread")).toBeVisible();
  }
  for (const text of [
    "Kemi nudged you about CFA reading.",
    "Maya accepted your invite. You are now accountability partners.",
    "You hit a 5-day streak. Keep it going tomorrow.",
    "Your weekly summary is ready. Research took the most time.",
  ]) {
    await expect(item(page, text)).toBeVisible();
    await expect(item(page, text).getByText("Unread")).toHaveCount(0);
  }

  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(unread(page)).toHaveCount(0);
  await saved(page);
  await page.reload();
  await expect(item(page, "Gym starts in 10 minutes.")).toBeVisible();
  await expect(unread(page)).toHaveCount(0);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Notifications", exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Notifications (unread)" })).toHaveCount(0);
});

test("Not now, Snooze 15 min and tapping a notification are saved", async ({ page }) => {
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("button", { name: "Plan it" })).toHaveCount(0);

  await page.getByRole("button", { name: "Snooze 15 min" }).click();
  await expect(item(page, "Gym starts in 10 minutes.")).toHaveCount(0);

  await item(page, "Tolu cheered you on").getByRole("button").click();
  await expect(item(page, "Tolu cheered you on").getByText("Unread")).toHaveCount(0);

  await saved(page);
  await page.reload();
  await expect(item(page, "Tolu cheered you on")).toBeVisible();
  await expect(item(page, "Tolu cheered you on").getByText("Unread")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Plan it" })).toHaveCount(0);
  await expect(item(page, "Gym starts in 10 minutes.")).toHaveCount(0); // still snoozed
});

test("Start opens the task's focus timer; the weekly summary opens Profile", async ({ page, seededUser }) => {
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(new RegExp(`/tasks/${seededUser!.ids.Gym}/focus$`));

  await page.goto("/notifications");
  await expect(page.getByRole("button", { name: "Start" })).toHaveCount(0); // used
  await page.getByRole("link", { name: /Your weekly summary is ready/ }).click();
  await expect(page).toHaveURL(/\/profile$/);
});
