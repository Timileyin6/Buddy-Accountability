import { expect, test } from "./fixtures";

// Every page opens without an error, in both layouts (as the shared test account, which has no tasks).
const PAGES = [
  "/",
  "/calendar",
  "/calendar?view=year",
  "/calendar?view=month",
  "/calendar?view=day",
  "/calendar?empty=1",
  "/friends",
  "/friends?empty=1",
  // A partner who doesn't exist shows "This partner isn't here any more"
  "/friends/not-a-partner",
  "/profile",
  "/notifications",
  "/settings",
  "/settings/colours",
  // A task that doesn't exist shows "This task isn't here any more"
  "/tasks/not-a-task",
  "/tasks/not-a-task/focus",
  // An invite code that doesn't exist shows "This invite link doesn't work"
  "/join/k7m2q9xd4p",
];

for (const path of PAGES) {
  test(`opens ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading").filter({ visible: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
