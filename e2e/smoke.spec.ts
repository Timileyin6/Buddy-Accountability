import { expect, test } from "./fixtures";

// Every page opens without an error, in both layouts.
const PAGES = [
  "/",
  "/?empty=1",
  "/calendar",
  "/calendar?view=year",
  "/calendar?view=month",
  "/calendar?view=day",
  "/calendar?empty=1",
  "/friends",
  "/friends?empty=1",
  "/friends/tolu",
  "/profile",
  "/notifications",
  "/settings",
  "/settings/colours",
  "/tasks/t-12-14-2",
  "/tasks/t-12-14-2/focus",
  "/sign-in",
  "/welcome",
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
