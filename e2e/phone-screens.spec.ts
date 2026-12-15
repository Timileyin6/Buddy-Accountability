import { expect, test } from "./fixtures";

// Phone layout: the screens outside the four tabs (Phase 4b).
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
});

const TASK = "/tasks/t-12-14-2";

test("Task details: steps, add a step, edit, focus link", async ({ page }) => {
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lit review");

  await expect(page.getByRole("link", { name: "Start focus" })).toHaveAttribute("href", `${TASK}/focus`);
});

test("Focus timer: starts at the time left, +5, play/pause, End, break", async ({ page }) => {
  await page.goto(`${TASK}/focus`);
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

test("Focus timer: Mark task as done goes Home", async ({ page }) => {
  await page.goto(`${TASK}/focus`);
  await page.getByRole("button", { name: "End", exact: true }).click();
  await page.getByRole("button", { name: "Mark task as done" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("Notifications: mark all read and inline actions", async ({ page }) => {
  await page.goto("/notifications");
  await expect(page.getByText("Unread").filter({ visible: true })).toHaveCount(3);
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("button", { name: "Plan it" })).toHaveCount(0);
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.getByText("Unread").filter({ visible: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page).toHaveURL(/\/tasks\/t-12-14-4\/focus$/);
});

test("Settings: toggles and week start", async ({ page }) => {
  await page.goto("/settings");
  const buffer = page.getByRole("switch", { name: "Add buffer between tasks" });
  await expect(buffer).toHaveAttribute("aria-checked", "false");
  await buffer.click();
  await expect(buffer).toHaveAttribute("aria-checked", "true");
  await page.getByRole("button", { name: /Week starts on/ }).click();
  await expect(page.getByRole("button", { name: /Week starts on/ })).toContainText("Sunday");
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

test("Friend's week: pick a day and change what they see", async ({ page }) => {
  await page.goto("/friends/tolu");
  await expect(page.getByRole("heading", { level: 2, name: "Today" })).toBeVisible();
  await page.getByRole("button", { name: /^Tue 15/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Tue, Dec 15" })).toBeVisible();
  await page.getByRole("button", { name: "More options" }).click();
  const sheet = page.getByRole("dialog", { name: "What Tolu sees" });
  await sheet.getByRole("button", { name: "Busy or free only" }).click();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Busy").first()).toBeVisible();
});

test("Welcome: three steps then Home; Skip goes Home", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.getByText("I already have an account")).toHaveCount(0);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("heading", { name: "Let AI plan your week" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Get started" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/welcome");
  await page.getByRole("link", { name: "Skip" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("Sign in: no Apple; Create account goes to Welcome", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: /Apple/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Create account" }).first().click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(page.getByLabel("Your name")).toBeVisible();
  await page.getByRole("button", { name: "Create account" }).last().click();
  await expect(page).toHaveURL(/\/welcome$/);
});

test("Accept invite: busy-only preview, then join", async ({ page }) => {
  await page.goto("/join/k7m2q9xd4p");
  await expect(page.getByRole("heading", { name: "Tolu wants you as an accountability partner" })).toBeVisible();
  await page.getByRole("button", { name: "Busy or free only" }).click();
  await expect(page.getByText("Advisor meeting")).toHaveCount(0);
  await expect(page.getByText("Busy", { exact: true })).toHaveCount(3);
  await page.getByRole("link", { name: "Accept and join" }).click();
  await expect(page).toHaveURL(/\/friends$/);
});
