import { expect, test } from "./fixtures";

// Phone layout (under 1024px): the four tabs.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "phone", "phone layout only");
});

test("Home: add a task from the sheet and see it in the calendar", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hi, Fiyin" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Happening now" })).toContainText("35 min left");

  await page.getByRole("button", { name: "Add task", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "New task" });
  await sheet.getByLabel("Task name").fill("Write chapter 2");
  await sheet.getByRole("radio", { name: "Health" }).click();
  await sheet.getByRole("button", { name: "Save task" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("link", { name: /Write chapter 2/ })).toBeVisible();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("link", { name: /Write chapter 2/ })).toBeVisible();
});

test("Home: the Add task sheet explains a time it can't read", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add task", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "New task" });
  await sheet.getByLabel("Task name").fill("Read");
  await sheet.getByLabel("Time").fill("later");
  await sheet.getByRole("button", { name: "Save task" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Write the time like 3:00 – 4:00 PM.");
});

test("Home: mark as done and +15 min", async ({ page }) => {
  await page.goto("/");
  const now = page.getByRole("region", { name: "Happening now" });
  await now.getByRole("button", { name: "+15 min" }).click();
  await expect(now).toContainText("50 min left");
  await now.getByRole("button", { name: "Mark as done" }).click();
  await expect(now).toBeHidden();
});

test("Home: the assistant proposes, Keep adds the tasks, Undo changes removes them", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Main" });
  const openChat = () => page.getByRole("button", { name: "Plan with AI" }).click();
  const chat = page.getByRole("dialog", { name: "Planning assistant" });

  await page.goto("/");
  await openChat();
  await expect(chat).toContainText("Here's a plan:");
  await chat.getByRole("button", { name: "Keep" }).click();
  await expect(chat.getByRole("button", { name: "Keep" })).toBeDisabled();
  await chat.getByRole("button", { name: "Back" }).click();

  // Tabs are client-side links, so the sample data (and the kept plan) stays.
  await nav.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "December 16" }).click();
  await expect(page.getByRole("link", { name: /Assignment 2/ })).toBeVisible();

  await nav.getByRole("link", { name: "Home" }).click();
  await openChat();
  await chat.getByRole("button", { name: "Undo changes" }).click();
  await chat.getByLabel("Message").fill("Thanks");
  await chat.getByRole("button", { name: "Send" }).click();
  await expect(chat).toContainText("Thanks");
  await chat.getByRole("button", { name: "Back" }).click();

  await nav.getByRole("link", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "December 16" }).click();
  await expect(page.getByRole("link", { name: /Assignment 2/ })).toHaveCount(0);
});

test("Calendar: Year → month → date, Week → day, Today", async ({ page }) => {
  await page.goto("/calendar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("December 2026");

  await page.getByRole("button", { name: "Year" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2026");
  await page.getByRole("button", { name: "March 2026" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("March 2026");
  await expect(page).toHaveURL(/view=month&date=2026-03-01/);

  await page.getByRole("button", { name: "Today" }).click();
  await page.getByRole("button", { name: "December 16" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Wed, Dec 16" })).toBeVisible();

  await page.getByRole("button", { name: "Week" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dec 14 – 20");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dec 21 – 27");
  await page.getByRole("button", { name: "Tuesday 22 December" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tue, Dec 22");
  await expect(page.getByRole("button", { name: "Day", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("Calendar: the address opens a view directly", async ({ page }) => {
  await page.goto("/calendar?view=week&date=2026-12-30");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dec 28 – Jan 3");
});

test("Friends: partners expand one at a time; cheer is sent once", async ({ page }) => {
  await page.goto("/friends");
  const tolu = page.getByRole("button", { name: /Tolu A\./ });
  const maya = page.getByRole("button", { name: /Maya R\./ });
  await expect(tolu).toHaveAttribute("aria-expanded", "true");
  await maya.click();
  await expect(maya).toHaveAttribute("aria-expanded", "true");
  await expect(tolu).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Cheer them on, Maya" }).click();
  await expect(page.getByRole("button", { name: "Cheer sent, Maya" })).toBeDisabled();
  await expect(page.getByRole("main").getByText(/\/join\/k7m2q9xd4p$/)).toBeVisible();
});

test("Empty states: Quick start adds and removes a task", async ({ page }) => {
  await page.goto("/?empty=1");
  await expect(page.getByRole("heading", { name: "Your day is wide open" })).toBeVisible();
  const gym = page.getByRole("button", { name: "Gym", exact: true });
  await gym.click();
  await expect(page.getByRole("button", { name: "Gym added" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Gym added" }).click();
  await expect(gym).toHaveAttribute("aria-pressed", "false");

  await page.goto("/calendar?empty=1");
  await expect(page.getByRole("heading", { name: "Nothing planned for today" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Connect calendar" })).toHaveCount(0);

  await page.goto("/friends?empty=1");
  await expect(page.getByRole("heading", { name: "Plans stick better with a partner" })).toBeVisible();
});

test("Profile hides Connect calendar and links to Task colours and Settings", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText("Connect Google or Apple Calendar")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Task colours/ })).toHaveAttribute("href", "/settings/colours");
  await expect(page.getByRole("link", { name: /Settings/ })).toHaveAttribute("href", "/settings");
});
