import { expect, saved, test } from "./fixtures";

// Phone layout: the screens outside the four tabs (Phase 4b).
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
});

/** Literature review on the design's Monday (it repeats on weekdays). */
const litReview = (u: { ids: Record<string, string> } | null, date = "2026-12-14") => `/tasks/${u!.ids["Literature review"]}_${date}`;

test.describe("with the design's tasks", () => {
  test.use({ seeded: true });


  test("Task details: steps, add a step, edit, focus link", async ({ page, seededUser }) => {
    const TASK = litReview(seededUser);
    await page.goto(TASK);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Literature review");
    await expect(page.getByText("2 of 4 done").filter({ visible: true })).toBeVisible();
    await page.getByRole("checkbox", { name: "Write a summary of each" }).click();
    await expect(page.getByText("3 of 4 done").filter({ visible: true })).toBeVisible();

    await page.getByRole("button", { name: "+ Add a step" }).click();
    await page.getByLabel("New step").fill("Email advisor");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("checkbox", { name: "Email advisor" })).toBeVisible();

    await page.getByRole("button", { name: "Edit" }).click();
    const sheet = page.getByRole("dialog", { name: "Edit task" });
    await sheet.getByLabel("Task name").fill("Lit review");
    await sheet.getByRole("button", { name: "Save task" }).click();
    // It repeats on weekdays, so it asks which days; a new name can't be saved for one day only.
    await expect(sheet.getByRole("button", { name: "This one" })).toBeDisabled();
    await sheet.getByRole("button", { name: "All" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lit review");
    await saved(page);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lit review");
    await expect(page.getByRole("checkbox", { name: "Email advisor" })).toBeVisible();

    await expect(page.getByRole("link", { name: "Start focus" })).toHaveAttribute("href", `${TASK}/focus`);
  });

  test("Focus timer: starts at the time left, +5, play/pause, End, break", async ({ page, seededUser }) => {
    await page.goto(`${litReview(seededUser)}/focus`);
    const timer = page.getByRole("timer");
    // 12:30–1:30 PM task at 12:55 → 35 minutes left (DECISIONS → Focus timer length).
    // It starts running straight away, as in the design.
    await expect(timer).toHaveText(/^(35:00|34:5\d)$/);
    await expect(page.getByText("Focusing").filter({ visible: true })).toBeVisible();
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByText("Paused · tap play").filter({ visible: true })).toBeVisible();
    const paused = await timer.textContent();
    await page.getByRole("button", { name: "Add 5 minutes" }).click();
    const [m, sec] = paused!.split(":").map(Number);
    await expect(timer).toHaveText(`${m + 5}:${String(sec).padStart(2, "0")}`);
    await page.getByRole("button", { name: "Start" }).click();
    await expect(page.getByText("Focusing").filter({ visible: true })).toBeVisible();

    await page.getByRole("button", { name: "End", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Nice work" })).toBeVisible();
    await page.getByRole("button", { name: "Take a 5 min break, then continue" }).click();
    await expect(timer).toHaveText(/^0[45]:\d\d$/);
    await expect(page.getByText("On a break").filter({ visible: true })).toBeVisible();
    await page.getByRole("button", { name: "End break" }).click();
    await expect(page.getByText("Focusing").filter({ visible: true })).toBeVisible();
  });

  test("Focus timer: Mark task as done goes Home", async ({ page, seededUser }) => {
    await page.goto(`${litReview(seededUser)}/focus`);
    await page.getByRole("button", { name: "End", exact: true }).click();
    await page.getByRole("button", { name: "Mark task as done" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("Repeating task: done, delete and edit one day or all of them", async ({ page, seededUser }) => {
    // A long walk through many pages: it takes about 25 seconds, too close to the usual 30.
    test.setTimeout(60_000);
    // Mark Monday as done: Tuesday is still to do.
    await page.goto(litReview(seededUser));
    await page.getByRole("button", { name: "Mark as done" }).click();
    await expect(page.getByRole("button", { name: "Mark as not done" })).toBeVisible();
    await saved(page);
    await page.goto(litReview(seededUser, "2026-12-15"));
    await expect(page.getByText("Weekdays").filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Mark as done" })).toBeVisible();

    // Delete only Tuesday.
    await page.getByRole("button", { name: "Delete task" }).click();
    await page.getByRole("dialog", { name: "Delete task" }).getByRole("button", { name: "This one" }).click();
    await expect(page).toHaveURL(/\/$/);
    await saved(page);
    await page.goto(litReview(seededUser, "2026-12-15"));
    await expect(page.getByRole("heading", { name: "This task isn't here any more" })).toBeVisible();

    // Move only Wednesday to the afternoon.
    await saved(page);
    await page.goto(litReview(seededUser, "2026-12-16"));
    await page.getByRole("button", { name: "Edit" }).click();
    const sheet = page.getByRole("dialog", { name: "Edit task" });
    await sheet.getByRole("button", { name: /^Time / }).click();
    await sheet.getByRole("button", { name: "Type the time" }).click();
    await sheet.getByLabel("Time", { exact: true }).fill("4:00 – 5:00 PM");
    await sheet.getByRole("button", { name: "Save task" }).click();
    await sheet.getByRole("button", { name: "This one" }).click();
    await expect(page.getByText("Wed 16 Dec · 4:00 – 5:00 PM").filter({ visible: true })).toBeVisible();
    await saved(page);
    await page.goto(litReview(seededUser, "2026-12-17"));
    await expect(page.getByText("Thu 17 Dec · 12:30 – 1:30 PM").filter({ visible: true })).toBeVisible();

    // Make it repeat on Mondays and Wednesdays only, from Thursday on.
    await page.getByRole("button", { name: "Edit" }).click();
    await sheet.getByRole("button", { name: "Weekly" }).click();
    const days = sheet.getByRole("group", { name: "On these days" });
    await days.getByRole("button", { name: "Mon" }).click();
    await days.getByRole("button", { name: "Wed" }).click();
    await days.getByRole("button", { name: "Thu" }).click();
    await sheet.getByRole("button", { name: "Save task" }).click();
    await sheet.getByRole("button", { name: "This and future" }).click();
    // Thursday is no longer one of its days, so the page moves to its next day: next Monday.
    await expect(page.getByText("Mon 21 Dec · 12:30 – 1:30 PM").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Mon, Wed").filter({ visible: true })).toBeVisible();
    await saved(page);
    await page.goto(litReview(seededUser, "2026-12-14"));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Literature review");
    await saved(page);
    await page.goto(litReview(seededUser, "2026-12-18"));
    await expect(page.getByRole("heading", { name: "This task isn't here any more" })).toBeVisible();
  });
});



test.describe("Settings on its own account", () => {
  // Its own account: changing the week start on the shared one broke the Calendar tests running
  // at the same time.
  test.use({ seeded: true });

  test("Settings: toggles and week start", async ({ page }) => {
    await page.goto("/settings");
    const buffer = page.getByRole("switch", { name: "Add buffer between tasks" });
    await expect(buffer).toHaveAttribute("aria-checked", "false");
    await buffer.click();
    await expect(buffer).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: /Week starts on/ }).click();
    const sheet = page.getByRole("dialog", { name: "Week starts on" });
    await sheet.getByText("Sunday").click();
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("button", { name: /Week starts on/ })).toContainText("Sunday");
  });
});

test("Task colours: change a colour and add a category", async ({ page }) => {
  await page.goto("/settings/colours");
  await page.getByRole("radio", { name: "Teal" }).click();
  await expect(page.getByRole("radio", { name: "Teal" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: "+ New category" }).click();
  const sheet = page.getByRole("dialog", { name: "New category" });
  await sheet.getByLabel("Name").fill("Side project");
  await sheet.getByRole("button", { name: "Save category" }).click();
  await expect(page.getByRole("button", { name: /Side project/ })).toBeVisible();
});

// Welcome and Sign in are tested in auth.spec.ts (they need a signed-out visitor).
// Friends, Friend's week and Accept invite are tested in friends.spec.ts (they need partners).

