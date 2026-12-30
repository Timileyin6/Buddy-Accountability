import type { Page } from "@playwright/test";
import { api, createTestUser, deleteTestUser, signInWithForm, today } from "./auth-helpers";
import { expect, saved, test } from "./fixtures";

/**
 * Profile with a real history, on the real date (the server plans from its own clock):
 * - Classes 9:00 – 10:30 done on the last 5 days, 30 minutes over on the focus timer
 * - Gym every day at 5 PM, never done; Research on the next 2 afternoons
 */
async function createHistory() {
  const user = await createTestUser({ onboarded: true, name: "Fiyin" });
  await api(`/rest/v1/profiles?id=eq.${user.id}`, { method: "PATCH", body: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
  const categories = await api<{ id: string; name: string }[]>(`/rest/v1/categories?select=id,name&user_id=eq.${user.id}`);
  const row = (title: string, category: string, days: number, from: number, to: number, more = {}) => ({
    user_id: user.id,
    category_id: categories.find((c) => c.name === category)!.id,
    title,
    start_at: today(from, days).toISOString(),
    end_at: today(to, days).toISOString(),
    status: "todo",
    repeat_freq: "none",
    ...more,
  });
  const tasks = await api<{ id: string; title: string; start_at: string }[]>("/rest/v1/tasks?select=id,title,start_at", {
    method: "POST",
    prefer: "return=representation",
    body: [
      ...[1, 2, 3, 4, 5].map((d) => row("UPS class", "Classes", -d, 9, 10.5, { status: "done" })),
      row("Gym", "Health", -5, 17, 18, { repeat_freq: "daily" }),
      ...[1, 2].map((d) => row("Paper", "Research", d, 13, 17)),
    ],
  });
  await api("/rest/v1/focus_sessions", {
    method: "POST",
    body: tasks
      .filter((t) => t.title === "UPS class")
      .map((t) => ({
        user_id: user.id,
        task_id: t.id,
        occurrence_date: new Date(t.start_at).toLocaleDateString("en-CA"),
        started_at: t.start_at,
        ended_at: t.start_at,
        planned_seconds: 7200,
        focused_seconds: 7200,
      })),
  });
  return user;
}

let user: { id: string; email: string };
test.beforeEach(async ({ page }) => {
  user = await createHistory();
  await page.context().clearCookies();
  await page.goto("/sign-in");
  await signInWithForm(page, user.email);
  await page.waitForURL(/\/$/);
  await page.goto("/profile");
});
test.afterEach(async () => {
  if (user) await deleteTestUser(user.id);
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).filter({ visible: true });
const text = (page: Page, t: string) => page.getByText(t, { exact: true }).filter({ visible: true });
const chat = (page: Page, project: string) =>
  project === "desktop"
    ? page.getByRole("complementary", { name: "Plan with AI" })
    : page.getByRole("dialog", { name: "Planning assistant" });

test("Try mornings and Reschedule show a plan, and Keep applies it", async ({ page }, info) => {
  await expect(text(page, "You focus best between 9 and 11 AM")).toBeVisible();
  await button(page, "Try mornings").click();
  await expect(page).toHaveURL(/assistant=1/);
  const panel = chat(page, info.project.name);
  await expect(panel).toContainText("Gym (moved)");
  const moved = () => api<{ moved_start: string }[]>(`/rest/v1/task_exceptions?select=moved_start,tasks!inner(user_id)&tasks.user_id=eq.${user.id}`);
  expect(await moved()).toHaveLength(0); // nothing moves before Keep
  await panel.getByRole("button", { name: "Keep" }).click();
  await saved(page);
  await expect.poll(async () => (await moved()).length).toBeGreaterThanOrEqual(6);
  // Today's Gym goes to the next free time this morning, which depends on when the test runs.
  for (const m of await moved()) {
    const start = new Date(m.moved_start);
    if (start.toDateString() === new Date().toDateString()) expect(start.getHours()).toBeLessThan(12);
    else expect(start.getHours()).toBe(8);
  }

  // Again without reloading: the chat must open a second time.
  if (info.project.name === "phone") await panel.getByRole("button", { name: "Back" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Profile" }).filter({ visible: true }).click();
  await button(page, "Reschedule research").click();
  await expect(chat(page, info.project.name)).toContainText("Paper (moved)");
});

test("Add buffers turns the setting on", async ({ page }) => {
  await expect(text(page, "Classes tasks run 30 min over")).toBeVisible();
  await button(page, "Add buffers").click();
  await expect(button(page, "Buffers are on")).toBeDisabled();
  await saved(page);
  const [p] = await api<{ auto_buffer: boolean }[]>(`/rest/v1/profiles?select=auto_buffer&id=eq.${user.id}`);
  expect(p.auto_buffer).toBe(true);
});

test("the numbers follow Week, Month and Year", async ({ page }, info) => {
  // The 5 finished days end yesterday, and today still counts as open.
  if (info.project.name === "phone") {
    await expect(page.locator("div", { hasText: /^5day streak$/ }).filter({ visible: true }).first()).toBeVisible();
    await expect(text(page, "Gym slipped 5 of 5 times in the last 4 weeks")).toBeVisible();
    await page.screenshot({ path: "test-results/profile-phone.png" });
    await button(page, "Try mornings").scrollIntoViewIfNeeded();
    await page.screenshot({ path: "test-results/profile-phone-2.png" });
    return;
  }
  await expect(text(page, "5 days")).toBeVisible();
  const chart = page.locator("section", { has: page.getByRole("heading", { name: /^Focus hours per/ }) }).filter({ visible: true });
  await expect(chart.getByRole("listitem")).toHaveCount(7);
  await page.screenshot({ path: "test-results/profile-desktop.png" });
  await button(page, "Year").click();
  await expect(chart.getByRole("heading", { name: "Focus hours per month" })).toBeVisible();
  await expect(chart.getByRole("listitem")).toHaveCount(12);
});
