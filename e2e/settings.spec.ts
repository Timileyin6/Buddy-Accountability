import { readFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { api, field, formAlert, newEmail, PASSWORD, realEmailConfigured, signInWithForm } from "./auth-helpers";
import { expect, saved, test } from "./fixtures";

// Every test changes its own throwaway account.
test.use({ seeded: true });

const row = (page: Page, name: string | RegExp) => page.getByRole("button", { name }).filter({ visible: true });
const profile = async (id: string) => (await api(`/rest/v1/profiles?id=eq.${id}`) as Record<string, unknown>[])[0];

test("name, week start, task length, working hours and friends' level are saved", async ({ page, seededUser }) => {
  await page.goto("/settings");
  await row(page, /^Name/).click();
  await field(page, "Name").fill("  ");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(formAlert(page)).toHaveText("Please enter your name.");
  await field(page, "Name").fill("Fiyin A.");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(row(page, /^Name/)).toContainText("Fiyin A.");

  for (const [name, choice] of [["Week starts on", "Sunday"], ["Default task length", "45 min"], ["Friends can see", "Busy or free only"]]) {
    await row(page, new RegExp(`^${name}`)).click();
    const sheet = page.getByRole("dialog", { name });
    await sheet.getByText(choice, { exact: true }).click();
    await expect(sheet.getByRole("radio", { name: choice })).toBeChecked();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(row(page, new RegExp(`^${name}`))).toContainText(choice);
  }

  await row(page, /^Working hours/).click();
  const hours = page.getByRole("dialog", { name: "Working hours" });
  // Moving the start leaves the end alone.
  await hours.getByRole("spinbutton", { name: "Start hour" }).press("ArrowUp");
  await expect(hours.getByRole("button", { name: "Starts 9:00 AM" })).toBeVisible();
  await expect(hours.getByRole("button", { name: "Ends 8:00 PM" })).toBeVisible();
  await hours.getByRole("button", { name: "Type the time" }).click();
  await hours.getByLabel("Hours").fill("6 PM – 9 AM");
  await hours.getByRole("button", { name: "Save" }).click();
  await expect(formAlert(page)).toHaveText("The end time must be after the start time.");
  await hours.getByLabel("Hours").fill("9 AM – 5:30 PM");
  await hours.getByRole("button", { name: "Save" }).click();
  await expect(row(page, /^Working hours/)).toContainText("9 AM – 5:30 PM");

  await saved(page);
  expect(await profile(seededUser!.id)).toMatchObject({
    name: "Fiyin A.", week_start: "sun", default_task_minutes: 45, share_level: "busy", work_start: "09:00:00", work_end: "17:30:00",
  });
});

test("every toggle is saved", async ({ page, seededUser }) => {
  await page.goto("/settings");
  const toggles = {
    "Add buffer between tasks": ["auto_buffer", true],
    "Task reminders": ["notify_reminders", false],
    "Morning summary": ["notify_morning_summary", false],
    "Weekly summary": ["notify_weekly_summary", false],
    "Streak alerts": ["notify_streak_alerts", false],
    "Friend activity": ["notify_friend_activity", false],
    "Let AI learn from my habits": ["ai_learning", false],
  } as const;
  for (const [name, [, on]] of Object.entries(toggles)) {
    const toggle = page.getByRole("switch", { name }).filter({ visible: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", String(on));
  }
  await saved(page);
  expect(await profile(seededUser!.id)).toMatchObject(Object.fromEntries(Object.values(toggles)));
});

test("change password: the current one is checked, then only the new one works", async ({ page, seededUser }) => {
  await page.goto("/settings");
  await row(page, /^Password/).click();
  await field(page, "Current password").fill("not-the-password");
  await field(page, "New password").fill("short");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(formAlert(page)).toHaveText("Password needs at least 8 characters.");
  await field(page, "New password").fill("a-Brand-new-1");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(formAlert(page)).toHaveText("That password isn't right.");
  await field(page, "Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signInWithForm(page, seededUser!.email);
  await expect(formAlert(page)).toHaveText("That email or password isn't right.");
  await signInWithForm(page, seededUser!.email, "a-Brand-new-1");
  await expect(page).toHaveURL(/\/$/);
});

test("change email: works straight away, and the profile follows", async ({ page, seededUser }) => {
  test.skip(!realEmailConfigured, "Add E2E_EMAIL=<your email> to .env.local");
  const next = newEmail();
  await page.goto("/settings");
  await row(page, /^Email/).click();
  await field(page, "New email").fill(next);
  await field(page, "New email again").fill("typo@example.com");
  await field(page, "Current password").fill(PASSWORD);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(formAlert(page)).toHaveText("The two emails don't match.");
  await field(page, "New email again").fill(next);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(row(page, /^Email/)).toContainText(next);
  expect((await profile(seededUser!.id)).email).toBe(next);

  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signInWithForm(page, next);
  await expect(page).toHaveURL(/\/$/);
});

test("Google-only accounts: no password to change, and deleting asks for the email", async ({ page, seededUser }) => {
  await page.route("**/auth/v1/user", async (route) => {
    const res = await route.fetch();
    const user = await res.json();
    await route.fulfill({ response: res, json: { ...user, identities: [{ provider: "google" }] } });
  });
  await page.goto("/settings");
  await row(page, /^Password/).click();
  await expect(page.getByText("You sign in with Google, so there is no Buddy password to change.")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await row(page, "Delete account").click();
  await expect(field(page, `Type ${seededUser!.email} to confirm`)).toBeVisible();
});

test.describe("with partners", () => {
  test.use({ partners: true });

  test("Download my data has your tasks and nothing about your partners", async ({ page }) => {
    await page.goto("/settings");
    const waiting = page.waitForEvent("download");
    await row(page, /^Download my data/).click();
    const file = await waiting;
    expect(file.suggestedFilename()).toBe("buddy-data-2026-12-14.json");
    const text = await readFile(await file.path(), "utf8");
    const data = JSON.parse(text);
    expect(data.tasks).toHaveLength(7);
    expect(data.tasks.find((t: { title: string }) => t.title === "Literature review").steps).toHaveLength(4);
    expect(data.partners).toHaveLength(2);
    expect(text).not.toMatch(/Tolu|Maya|Thesis writing|Doctor visit|Stats lecture/);
  });
});

test("delete account: wrong password deletes nothing; the right one removes everything", async ({ page, seededUser }) => {
  const id = seededUser!.id;
  await page.goto("/settings");
  await row(page, "Delete account").click();
  const sheet = page.getByRole("dialog", { name: "Delete account?" });
  await sheet.getByLabel("Your password").fill("not-the-password");
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await expect(formAlert(page)).toHaveText("That password isn't right.");
  expect(await profile(id)).toBeTruthy();

  await sheet.getByLabel("Your password").fill(PASSWORD);
  await sheet.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(await profile(id)).toBeUndefined();
  expect(await api(`/rest/v1/tasks?user_id=eq.${id}`)).toEqual([]);
  await signInWithForm(page, seededUser!.email);
  await expect(formAlert(page)).toHaveText("That email or password isn't right.");
});

test("the delete address refuses signed-out visitors", async ({ playwright, baseURL }) => {
  const visitor = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const res = await visitor.post("/api/account/delete", { data: { proof: "x" }, maxRedirects: 0 });
  expect([307, 401]).toContain(res.status());
  await visitor.dispose();
});

