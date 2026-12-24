import { expect, test as base, type Page } from "@playwright/test";
import { createSeededUser, DESIGN_NOW, deleteTestUser, signInWithForm } from "./auth-helpers";

type Seeded = Awaited<ReturnType<typeof createSeededUser>>;

/**
 * `test` with the Next.js dev-tools badge hidden. In the phone layout the badge sits on top
 * of the Home tab and catches clicks meant for the app. It only exists in `next dev`.
 *
 * `test.use({ seeded: true })`: the test gets its own new account with the design's Monday of
 * tasks, and the browser clock starts at the design's moment (Mon 14 Dec 2026, 12:55 PM), so
 * the screens match the designs and tests can change tasks without disturbing each other.
 * The account is deleted afterwards. `seededUser` gives its task ids.
 * Without it, tests share one signed-in account that has no tasks (empty states).
 */
export const test = base.extend<{ seeded: boolean; seededUser: Seeded | null }>({
  seeded: [false, { option: true }],
  seededUser: async ({ seeded }, provide) => {
    if (!seeded) return provide(null);
    const user = await createSeededUser();
    try {
      await provide(user);
    } finally {
      await deleteTestUser(user.id);
    }
  },
  page: async ({ page, seededUser }, provide) => {
    await page.addInitScript(() => {
      const hide = () => {
        const style = document.createElement("style");
        style.textContent = "nextjs-portal{display:none!important}";
        document.head.appendChild(style);
      };
      if (document.head) hide();
      else document.addEventListener("DOMContentLoaded", hide);
    });
    if (seededUser) {
      await page.clock.install({ time: DESIGN_NOW });
      await page.context().clearCookies();
      await page.goto("/sign-in");
      await signInWithForm(page, seededUser.email);
      await page.waitForURL(/\/$/);
      // Signing in took a few seconds; start the test at exactly 12:55.
      await page.clock.setSystemTime(DESIGN_NOW);
    }
    await provide(page);
  },
});

/** Waits until every change has been saved (see useSaving in lib/data/store.tsx). */
export async function saved(page: Page) {
  await expect(page.locator("html[data-saving]")).toHaveCount(0);
}

export { expect };
