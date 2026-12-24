import { expect, test as base, type Page } from "@playwright/test";
import { createPartner, createSeededUser, DESIGN_NOW, deleteTestUser, signInWithForm } from "./auth-helpers";

type Seeded = Awaited<ReturnType<typeof createSeededUser>>;
type PartnerUser = Awaited<ReturnType<typeof createPartner>>;

/**
 * The partners `test.use({ seeded: true, partners: true })` gives: Tolu shares task names
 * (one task is private and must never show), Maya shares busy/free only.
 */
async function makePartners(forUserId: string) {
  const tolu = await createPartner(forUserId, {
    name: "Tolu A.",
    color: "#4F7CFF",
    shares: "full",
    tasks: [
      { title: "Morning run", from: 8, to: 9, done: true, category: "Health" },
      { title: "Thesis writing", from: 9.5, to: 11, done: true },
      { title: "Lab meeting", from: 13, to: 14, category: "Work" },
      { title: "Doctor visit", from: 15, to: 16, isPrivate: true, category: "Personal" },
      { title: "TA office hours", from: 14, to: 15, days: 1, category: "Work" },
    ],
  });
  const maya = await createPartner(forUserId, {
    name: "Maya R.",
    color: "#FF8A3D",
    shares: "busy",
    tasks: [
      { title: "Stats lecture", from: 9, to: 10, done: true, category: "Classes" },
      { title: "Problem set", from: 15, to: 16 },
    ],
  });
  return { tolu, maya };
}

/**
 * `test` with the Next.js dev-tools badge hidden. In the phone layout the badge sits on top
 * of the Home tab and catches clicks meant for the app. It only exists in `next dev`.
 *
 * `test.use({ seeded: true })`: the test gets its own new account with the design's Monday of
 * tasks, and the browser clock starts at the design's moment (Mon 14 Dec 2026, 12:55 PM), so
 * the screens match the designs and tests can change tasks without disturbing each other.
 * The account is deleted afterwards. `seededUser` gives its task ids.
 * Without it, tests share one signed-in account that has no tasks (empty states).
 *
 * `test.use({ seeded: true, partners: true })` also gives that account two partners
 * (`partnerUsers`: Tolu shares task names, Maya busy/free only), deleted afterwards.
 */
export const test = base.extend<{
  seeded: boolean;
  partners: boolean;
  seededUser: Seeded | null;
  partnerUsers: { tolu: PartnerUser; maya: PartnerUser } | null;
}>({
  seeded: [false, { option: true }],
  partners: [false, { option: true }],
  seededUser: async ({ seeded }, provide) => {
    if (!seeded) return provide(null);
    const user = await createSeededUser();
    try {
      await provide(user);
    } finally {
      await deleteTestUser(user.id);
    }
  },
  partnerUsers: async ({ partners, seededUser }, provide) => {
    if (!partners || !seededUser) return provide(null);
    const made = await makePartners(seededUser.id);
    try {
      await provide(made);
    } finally {
      await deleteTestUser(made.tolu.id);
      await deleteTestUser(made.maya.id);
    }
  },
  page: async ({ page, seededUser, partnerUsers }, provide) => {
    void partnerUsers; // made before signing in, so the app loads them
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
