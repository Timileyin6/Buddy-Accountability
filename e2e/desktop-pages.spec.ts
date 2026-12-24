import { expect, test } from "./fixtures";

// Desktop layout (1024px and wider): sidebar pages.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== "desktop", "desktop layout only");
});







/** Literature review on the design's Monday. */
const litReview = (u: { ids: Record<string, string> } | null) => `/tasks/${u!.ids["Literature review"]}_2026-12-14`;

test.describe("with the design's tasks", () => {
  test.use({ seeded: true });

  test("layout: sidebar on desktop, no bottom tab bar", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Good afternoon, Fiyin" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Hi, Fiyin" })).toBeHidden();

    await nav.getByRole("link", { name: "Friends" }).click();
    await expect(page.getByRole("heading", { name: "Friends", exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Friends" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("Home: New task opens the centred dialog; Cancel closes it; Save adds the task", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "New task" }).click();
    const dialog = page.getByRole("dialog", { name: "New task" });
    await expect(dialog).toBeVisible();
    const box = await dialog.boundingBox();
    expect(Math.round(box!.width)).toBe(520);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "New task" }).click();
    await dialog.getByLabel("Task name").fill("Draft chapter 3");
    await dialog.getByRole("button", { name: "Save task" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("link", { name: /Draft chapter 3/ })).toBeVisible();
  });

  test("Home: task search finds titles and notes and opens Task details", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("searchbox", { name: "Search tasks" });
    await search.fill("reliance");
    const results = page.getByRole("list", { name: "Search results" });
    await expect(results.getByRole("link")).toHaveCount(1);
    await search.fill("zzz");
    await expect(page.getByText("No tasks match.")).toBeVisible();
    await search.fill("gym");
    await results.getByRole("link", { name: /Gym/ }).click();
    await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]+_2026-12-14$/);
    await expect(page.getByRole("dialog", { name: "Gym" })).toBeVisible();
  });

  test("Home: the assistant panel proposes, Keep adds tasks; Cheer is sent once", async ({ page }) => {
    await page.goto("/");
    const panel = page.getByRole("complementary", { name: "Plan with AI" });
    await expect(panel.getByRole("button", { name: "Undo changes" })).toHaveCount(0);
    await panel.getByRole("button", { name: "Keep" }).click();
    await expect(panel.getByRole("button", { name: "Keep" })).toBeDisabled();

    const cheer = page.getByRole("button", { name: "Cheer Tolu on" });
    await cheer.click();
    await expect(page.getByRole("button", { name: "Cheer sent, Tolu" })).toBeDisabled();
  });

  test("Calendar: opens on Week; Year → month → day; filters hide a category", async ({ page }) => {
    await page.goto("/calendar");
    await expect(page.getByRole("heading", { name: "Dec 14 – 20, 2026" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Week", exact: true })).toHaveAttribute("aria-pressed", "true");

    const gym = page.getByRole("group", { name: "Monday 14 December" }).getByRole("link", { name: /^Gym/ });
    await expect(gym).toBeVisible();
    await page.getByRole("checkbox", { name: "Health" }).click();
    await expect(gym).toBeHidden();
    // The filter is kept when you leave the Calendar and come back.
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }).click();
    await expect(page.getByRole("heading", { name: "Good afternoon, Fiyin" })).toBeVisible();
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Calendar" }).click();
    await expect(page.getByRole("checkbox", { name: "Health" })).not.toBeChecked();
    await expect(gym).toBeHidden();
    await page.getByRole("checkbox", { name: "Health" }).click();
    await expect(gym).toBeVisible();

    await page.getByRole("button", { name: "Next week" }).click();
    await expect(page.getByRole("heading", { name: "Dec 21 – 27, 2026" })).toBeVisible();
    await page.getByRole("button", { name: "Today", exact: true }).click();

    await page.getByRole("button", { name: "Year", exact: true }).click();
    await expect(page.getByRole("heading", { name: "2026", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "March 2026" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "March 2026" })).toBeVisible();
    await page.getByRole("button", { name: /^March 10,/ }).click();
    await expect(page.getByRole("heading", { name: "Tuesday, Mar 10" })).toBeVisible();
    await expect(page).toHaveURL(/view=day&date=2026-03-10/);
  });

  test("Calendar Day: summary and Add a task to this day", async ({ page }) => {
    await page.goto("/calendar?view=day&date=2026-12-14");
    await expect(page.getByText("2 of 7 done")).toBeVisible();
    await page.getByRole("button", { name: "Add a task to this day" }).click();
    const dialog = page.getByRole("dialog", { name: "New task" });
    await expect(dialog.getByLabel("Date")).toHaveValue("Mon, 14 Dec");
  });

  test("Task details: side panel over Home; Esc closes Edit first, then the panel", async ({ page, seededUser }) => {
    const TASK = litReview(seededUser);
    await page.goto("/");
    await page.goto(TASK);
    const panel = page.getByRole("dialog", { name: "Literature review" });
    await expect(panel).toBeVisible();
    expect(Math.round((await panel.boundingBox())!.width)).toBe(440);
    await expect(page.getByRole("heading", { name: "Good afternoon, Fiyin" })).toBeVisible();

    await panel.getByRole("button", { name: "Edit" }).click();
    const edit = page.getByRole("dialog", { name: "Edit task" });
    await expect(edit).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(edit).toBeHidden();
    await expect(panel).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page).toHaveURL(/\/$/);

    await page.goto(TASK);
    await expect(panel).toBeVisible();
    await page.mouse.click(200, 450);
    await expect(panel).toBeHidden();
  });

  test("Focus timer: desktop view runs, pauses and ends", async ({ page, seededUser }) => {
    await page.goto(`${litReview(seededUser)}/focus`);
    await expect(page.getByText(/^Focusing · ends/)).toBeVisible();
    await page.getByRole("button", { name: "Pause" }).click();
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    await page.getByRole("button", { name: "End", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Nice work" })).toBeVisible();
  });
});

test("Friends: pick a partner, see their week; /friends/[id] opens that partner", async ({ page }) => {
  await page.goto("/friends");
  const week = page.getByRole("region", { name: "Tolu A.'s week" });
  await expect(week.getByText("Morning run")).toBeVisible();
  await page.getByRole("button", { name: /^Maya R\./ }).click();
  const maya = page.getByRole("region", { name: "Maya R.'s week" });
  await expect(maya.getByText("Stats lecture")).toBeVisible();
  await maya.getByRole("button", { name: "Send a nudge, Maya" }).click();
  await expect(maya.getByRole("button", { name: "Nudge sent, Maya" })).toBeDisabled();

  await page.goto("/friends/kemi");
  await expect(page.getByRole("region", { name: "Kemi O.'s week" })).toBeVisible();
});

test("Profile: range switch and Settings link", async ({ page }) => {
  await page.goto("/profile");
  await expect(page.getByText(/Member since [A-Z][a-z]{2} \d{4}$/)).toBeVisible();
  await page.getByRole("button", { name: "Month", exact: true }).click();
  await expect(page.getByRole("button", { name: "Month", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/settings$/);
});



test("Notifications, Settings and Task colours use the sidebar layout", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "Main" });
  await page.goto("/notifications");
  await expect(nav).toBeVisible();
  const unread = page.getByText("Unread").filter({ visible: true });
  await expect(unread).toHaveCount(3);
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(unread).toHaveCount(0);

  await page.goto("/settings");
  await expect(nav.getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("switch", { name: "Weekly summary" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();

  await page.goto("/settings/colours");
  await expect(page.getByText("Click a category to change its colour")).toBeVisible();
  await page.getByRole("radio", { name: "Teal" }).click();
  await expect(page.getByRole("radio", { name: "Teal" })).toHaveAttribute("aria-checked", "true");
});
