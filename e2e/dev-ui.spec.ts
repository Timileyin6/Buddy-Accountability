import { expect, test } from "@playwright/test";

const COMPONENTS = [
  "Button", "IconButton", "TextField", "SegmentedControl", "Toggle", "Checkbox", "ColorSwatchPicker",
  "Chip and CategoryPill", "Avatar", "ProgressBar", "TaskRow", "NowCard", "BottomSheet and FullScreenModal",
  "ChatBubble", "BottomTabBar", "Sidebar", "StatTile", "EmptyState", "SettingsRow", "MonthGrid", "WeekGrid",
  "DayTimeline", "YearGrid", "TimerRing",
];

test("/dev/ui shows every component without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });

  await page.goto("/dev/ui");
  await expect(page.getByRole("heading", { level: 1, name: "UI kit" })).toBeVisible();
  for (const name of COMPONENTS) {
    await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("the Add task sheet opens, keeps focus inside and closes with Esc", async ({ page }) => {
  await page.goto("/dev/ui");
  const opener = page.getByRole("button", { name: "Open Add task sheet" });
  await opener.click();
  const sheet = page.getByRole("dialog", { name: "New task" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
});

test("a toggle switches with the keyboard", async ({ page }) => {
  await page.goto("/dev/ui");
  const sw = page.getByRole("switch", { name: "Example off" });
  await sw.focus();
  await page.keyboard.press("Space");
  await expect(sw).toHaveAttribute("aria-checked", "true");
});
