import type { Page } from "@playwright/test";
import { DESIGN_NOW } from "./auth-helpers";
import { api } from "./test-users.mjs";
import { expect, saved, test } from "./fixtures";

// Phase 9: the focus timer saves focus_sessions and keeps the right time through a locked
// phone (the clock jumps on while no timer runs) and a reload.

type SessionRow = {
  kind: string;
  occurrence_date: string;
  started_at: string;
  paused_at: string | null;
  ended_at: string | null;
  planned_seconds: number;
  focused_seconds: number;
};

const sessions = (taskId: string): Promise<SessionRow[]> =>
  api(`/rest/v1/focus_sessions?select=*&task_id=eq.${taskId}&order=started_at`);

const minutesAfter = (m: number) => new Date(DESIGN_NOW.getTime() + m * 60_000);

/** Like a phone locked for a while: the time moves on without the page running. */
async function sleepFor(page: Page, minutes: number) {
  await page.clock.setSystemTime(minutesAfter(minutes));
}

test.use({ seeded: true });

test.describe("phone", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "phone", "phone layout only"));

  test("from Task details: saves the session, keeps counting through a sleep and a reload, +5, End, Mark as done", async ({
    page,
    seededUser,
  }) => {
    const taskId = seededUser!.ids["Literature review"];
    const TASK = `/tasks/${taskId}_2026-12-14`;
    await page.goto(TASK);
    await page.getByRole("link", { name: "Start focus" }).click();
    await expect(page).toHaveURL(`${TASK}/focus`);

    // 12:55, the task ends at 1:30 → 35 minutes.
    const timer = page.getByRole("timer");
    await expect(timer).toHaveText(/^(35:00|34:5\d)$/);
    await saved(page);
    let rows = await sessions(taskId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "focus", occurrence_date: "2026-12-14", ended_at: null, planned_seconds: 2100 });

    // Phone locked for 10 minutes: the clock is still right when it wakes up.
    await sleepFor(page, 10);
    await expect(timer).toHaveText(/^(25:00|24:5\d)$/);

    // A reload (phones do this to sleeping tabs) carries on instead of starting again.
    await page.reload();
    await expect(timer).toHaveText(/^(25:00|24:5\d)$/);
    await expect(page.getByText("Focusing").filter({ visible: true })).toBeVisible();

    await page.getByRole("button", { name: "Add 5 minutes" }).click();
    await expect(timer).toHaveText(/^(30:00|29:5\d)$/);
    await page.getByRole("button", { name: "End", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Nice work" })).toBeVisible();
    await expect(page.getByText(/You focused for 10 minutes on Literature review/).filter({ visible: true })).toBeVisible();

    await saved(page);
    rows = await sessions(taskId);
    expect(rows).toHaveLength(1);
    expect(rows[0].ended_at).not.toBeNull();
    expect(rows[0].planned_seconds).toBe(2400);
    expect(rows[0].focused_seconds).toBeGreaterThanOrEqual(595);
    expect(rows[0].focused_seconds).toBeLessThanOrEqual(615);

    // Mark as done finishes this day of the repeating task.
    await page.getByRole("button", { name: "Mark task as done" }).click();
    await expect(page).toHaveURL(/\/$/);
    await saved(page);
    await page.goto(TASK);
    await expect(page.getByRole("button", { name: "Mark as not done" })).toBeVisible();
  });

  test("time running out while the phone is locked shows the completion screen", async ({ page, seededUser }) => {
    const taskId = seededUser!.ids["Literature review"];
    await page.goto(`/tasks/${taskId}_2026-12-14/focus`);
    await expect(page.getByRole("timer")).toBeVisible();
    await saved(page);

    await sleepFor(page, 50);
    await expect(page.getByRole("heading", { name: "Nice work" })).toBeVisible();
    await expect(page.getByText(/You focused for 35 minutes/).filter({ visible: true })).toBeVisible();
    await saved(page);
    const [row] = await sessions(taskId);
    // It ended when the time ran out (1:30 PM), not when the phone woke up.
    expect(new Date(row.ended_at!).getTime()).toBe(new Date(row.started_at).getTime() + row.planned_seconds * 1000);
    expect(row.focused_seconds).toBe(row.planned_seconds);
  });

  test("a break is saved as its own session", async ({ page, seededUser }) => {
    const taskId = seededUser!.ids["Literature review"];
    await page.goto(`/tasks/${taskId}_2026-12-14/focus`);
    await page.getByRole("button", { name: "End", exact: true }).click();
    await page.getByRole("button", { name: "Take a 5 min break, then continue" }).click();
    await expect(page.getByText("On a break").filter({ visible: true })).toBeVisible();
    await saved(page);
    expect((await sessions(taskId)).map((r) => [r.kind, r.ended_at === null])).toEqual([
      ["focus", false],
      ["break", true],
    ]);
  });

  test("Close stops the timer and keeps the time focused; Start focus then starts a new one", async ({ page, seededUser }) => {
    const taskId = seededUser!.ids["Literature review"];
    const TASK = `/tasks/${taskId}_2026-12-14`;
    await page.goto(TASK);
    await page.getByRole("link", { name: "Start focus" }).click();
    await expect(page.getByRole("timer")).toBeVisible();
    await sleepFor(page, 5);
    await expect(page.getByRole("timer")).toHaveText(/^(30:00|29:5\d)$/);

    await page.getByRole("button", { name: "Close" }).click();
    await expect(page).toHaveURL(TASK);
    await saved(page);
    let rows = await sessions(taskId);
    expect(rows).toHaveLength(1);
    expect(rows[0].ended_at).not.toBeNull();
    expect(rows[0].focused_seconds).toBeGreaterThanOrEqual(295);
    expect(rows[0].focused_seconds).toBeLessThanOrEqual(315);

    // At 1:00 PM the time left is 30 minutes.
    await page.getByRole("link", { name: "Start focus" }).click();
    await expect(page.getByRole("timer")).toHaveText(/^(30:00|29:5\d)$/);
    await expect(page.getByText("Focusing").filter({ visible: true })).toBeVisible();
    await saved(page);
    rows = await sessions(taskId);
    expect(rows).toHaveLength(2);
    expect(rows[1].ended_at).toBeNull();
  });
});

test.describe("desktop", () => {
  test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "desktop layout only"));

  test("Start focus on Home opens the timer and saves the session", async ({ page, seededUser }) => {
    const taskId = seededUser!.ids["Literature review"];
    await page.goto("/");
    await page.getByRole("link", { name: "Start focus" }).click();
    await expect(page).toHaveURL(`/tasks/${taskId}_2026-12-14/focus`);
    await expect(page.getByText(/^Focusing · ends 1:30\sPM$/)).toBeVisible();
    await saved(page);
    expect(await sessions(taskId)).toEqual([expect.objectContaining({ kind: "focus", planned_seconds: 2100, ended_at: null })]);
  });
});
