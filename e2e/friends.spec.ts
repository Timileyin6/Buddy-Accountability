import type { Browser, Page, TestInfo } from "@playwright/test";
import { api, createTestUser, deleteTestUser, PASSWORD, signInWithForm, today } from "./auth-helpers";
import { expect, saved, test } from "./fixtures";

const onlyPhone = (info: TestInfo) => test.skip(info.project.name !== "phone", "phone layout only");
const onlyDesktop = (info: TestInfo) => test.skip(info.project.name !== "desktop", "desktop layout only");

test.describe("with partners", () => {
  test.use({ seeded: true, partners: true });

  test("phone Friends: busy-only shows Busy, private tasks never show, cheer is sent once", async ({ page }, info) => {
    onlyPhone(info);
    await page.goto("/friends");
    const tolu = page.getByRole("button", { name: /Tolu A\./ });
    const maya = page.getByRole("button", { name: /Maya R\./ });
    await expect(page.getByRole("heading", { name: "Your partners · 2" })).toBeVisible();
    await expect(tolu).toHaveAttribute("aria-expanded", "true");
    await expect(tolu).toContainText("2 of 3 done");
    const main = page.getByRole("main");
    await expect(main.getByText("Lab meeting")).toBeVisible();
    await expect(page.getByText("Doctor visit")).toHaveCount(0);

    await maya.click();
    await expect(maya).toContainText("2 busy blocks");
    await expect(main.getByText("Busy", { exact: true })).toHaveCount(2);
    await expect(page.getByText("Stats lecture")).toHaveCount(0);
    await page.getByRole("button", { name: "Cheer them on, Maya" }).click();
    await expect(page.getByRole("button", { name: "Cheer sent, Maya" })).toBeDisabled();
    await saved(page);

    // Still sent after a reload (it is saved, and once a day).
    await page.reload();
    await page.getByRole("button", { name: /Maya R\./ }).click();
    await expect(page.getByRole("button", { name: "Cheer sent, Maya" })).toBeDisabled();
    await expect(page.getByTestId("invite-link").filter({ visible: true })).toHaveText(/\/join\/[a-hjkmnp-z2-9]{10}$/);
  });

  test("phone Friend's week: other days, shared goal, what they see, remove", async ({ page, partnerUsers }, info) => {
    onlyPhone(info);
    test.setTimeout(60_000); // a long journey with two reloads: about 20 seconds on its own
    await page.goto(`/friends/${partnerUsers!.tolu.id}`);
    await expect(page.getByRole("heading", { level: 1, name: "Tolu A." })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Today" })).toBeVisible();
    await expect(page.getByText("2 of 3 done")).toBeVisible();
    await page.getByRole("group", { name: "Tolu A.'s week" }).getByRole("button").nth(1).click();
    await expect(page.getByRole("heading", { level: 2, name: /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}$/ })).toBeVisible();
    await expect(page.getByText("TA office hours")).toBeVisible();

    // Shared goal: set it, +1, undo, +1.
    await page.getByRole("button", { name: "+ Set a shared goal" }).click();
    const goal = page.getByRole("dialog", { name: "Shared goal" });
    await goal.getByLabel("Goal").fill("Gym 4 times this week");
    await goal.getByLabel("Times this week").fill("4");
    await goal.getByRole("button", { name: "Save goal" }).click();
    await expect(page.getByRole("heading", { name: "Shared goal · Gym 4 times this week" })).toBeVisible();
    await page.getByRole("button", { name: "Add one to your count" }).click();
    await expect(page.getByRole("progressbar", { name: "You: 1 of 4" })).toBeVisible();
    await page.getByRole("button", { name: "Undo: take one off your count" }).click();
    await expect(page.getByRole("progressbar", { name: "You: 0 of 4" })).toBeVisible();
    await page.getByRole("button", { name: "Add one to your count" }).click();
    await saved(page);
    await page.reload();
    await expect(page.getByRole("progressbar", { name: "You: 1 of 4" })).toBeVisible();

    // What Tolu sees of my day, saved for this partner.
    await page.getByRole("button", { name: "More options" }).click();
    let sheet = page.getByRole("dialog", { name: "What Tolu sees" });
    await sheet.getByRole("button", { name: "Busy or free only" }).click();
    await sheet.getByRole("button", { name: "Done" }).click();
    await saved(page);
    await page.reload();
    await page.getByRole("button", { name: "More options" }).click();
    sheet = page.getByRole("dialog", { name: "What Tolu sees" });
    await expect(sheet.getByRole("button", { name: "Busy or free only" })).toHaveAttribute("aria-pressed", "true");

    // Remove, with a confirm step.
    await sheet.getByRole("button", { name: "Remove Tolu as a partner" }).click();
    await page.getByRole("dialog", { name: "Remove Tolu?" }).getByRole("button", { name: "Remove partner" }).click();
    await expect(page).toHaveURL(/\/friends$/);
    await expect(page.getByRole("heading", { name: "Your partners · 1" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Tolu A\./ })).toHaveCount(0);
  });

  test("Private in the Edit sheet hides the task from a partner who sees task names", async ({ page, seededUser, partnerUsers }) => {
    test.setTimeout(60_000);
    const seenByTolu = () => partnerDayTitles(partnerUsers!.tolu.email, seededUser!.id, "2026-12-14");
    expect(await seenByTolu()).toContain("Gym");

    await page.goto(`/tasks/${seededUser!.ids.Gym}_2026-12-14`);
    await page.getByRole("button", { name: "Edit" }).filter({ visible: true }).click();
    const sheet = page.getByRole("dialog", { name: "Edit task" });
    await sheet.getByRole("switch", { name: "Private" }).click();
    await sheet.getByRole("button", { name: "Save task" }).click();
    await expect(page.getByText("Nothing", { exact: true }).filter({ visible: true })).toBeVisible(); // Friends see
    await saved(page);
    const titles = await seenByTolu();
    expect(titles).not.toContain("Gym");
    expect(titles).toContain("CFA reading");

    // Still on after a reload, and it can be switched off again.
    await page.reload();
    await page.getByRole("button", { name: "Edit" }).filter({ visible: true }).click();
    await expect(sheet.getByRole("switch", { name: "Private" })).toHaveAttribute("aria-checked", "true");
    await page.screenshot({ path: `test-results/p14/private-${page.viewportSize()!.width}.png` });
    await sheet.getByRole("switch", { name: "Private" }).click();
    await sheet.getByRole("button", { name: "Save task" }).click();
    await saved(page);
    expect(await seenByTolu()).toContain("Gym");
  });

  test("desktop Friends: pick a partner, busy-only week, nudge, activity, share menu", async ({ page, partnerUsers }, info) => {
    onlyDesktop(info);
    await page.goto("/friends");
    const tolu = page.getByRole("region", { name: "Tolu A.'s week" });
    await expect(tolu.getByText("Lab meeting")).toBeVisible();
    await expect(tolu.getByText("Doctor visit")).toHaveCount(0);
    await expect(page.getByText(/^You and Tolu are now partners · /)).toBeVisible();

    await page.getByRole("button", { name: /^Maya R\./ }).click();
    const maya = page.getByRole("region", { name: "Maya R.'s week" });
    await expect(maya.getByText("Busy", { exact: true })).toHaveCount(2);
    await expect(maya.getByText("Problem set")).toHaveCount(0);
    await maya.getByRole("button", { name: "Send a nudge, Maya" }).click();
    await expect(maya.getByRole("button", { name: "Nudge sent, Maya" })).toBeDisabled();
    await maya.getByRole("button", { name: "More options" }).click();
    await expect(page.getByRole("dialog", { name: "What Maya sees" })).toBeVisible();
    await page.keyboard.press("Escape");
    await saved(page);

    await page.goto(`/friends/${partnerUsers!.maya.id}`);
    await expect(page.getByRole("region", { name: "Maya R.'s week" })).toBeVisible();
  });

  test("desktop Home: Partners today, Cheer is sent once", async ({ page }, info) => {
    onlyDesktop(info);
    await page.goto("/");
    await page.getByRole("button", { name: "Cheer Tolu on" }).click();
    await expect(page.getByRole("button", { name: "Cheer sent, Tolu" })).toBeDisabled();
    await expect(page.getByText("2 busy blocks")).toBeVisible();
  });
});

/** A signed-in phone browser for `email`. */
async function phoneBrowser(browser: Browser, baseURL: string | undefined, email: string): Promise<Page> {
  // Not the project's saved sign-in (new contexts get it by default): each person signs in themselves.
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  await page.goto("/sign-in");
  await signInWithForm(page, email);
  await page.waitForURL(/\/$/);
  return page;
}

test("invite link → accept with busy only → both see each other live → remove", async ({ browser, baseURL }, info) => {
  onlyPhone(info);
  test.setTimeout(120_000);
  const ada = await createTestUser({ onboarded: true, name: "Ada" });
  const ben = await createTestUser({ onboarded: true, name: "Ben" });
  try {
    await api("/rest/v1/tasks", {
      method: "POST",
      body: [
        { user_id: ada.id, title: "Thesis writing", start_at: today(0.5).toISOString(), end_at: today(1.5).toISOString() },
        { user_id: ben.id, title: "Secret plan", start_at: today(0.5).toISOString(), end_at: today(1.5).toISOString() },
      ],
    });
    const a = await phoneBrowser(browser, baseURL, ada.email);
    const b = await phoneBrowser(browser, baseURL, ben.email);

    await a.goto("/friends");
    await expect(a.getByRole("heading", { name: "Plans stick better with a partner" })).toBeVisible();
    const link = a.getByTestId("invite-link").filter({ visible: true });
    await expect(link).toHaveText(/\/join\/[a-hjkmnp-z2-9]{10}$/);
    const path = (await link.textContent())!.replace(/^.*(\/join\/)/, "$1");

    await b.goto(path);
    await expect(b.getByRole("heading", { name: "Ada wants you as an accountability partner" })).toBeVisible();
    await expect(b.getByText("Secret plan")).toBeVisible(); // Ben's own day as the preview
    await b.getByRole("button", { name: "Busy or free only" }).click();
    await expect(b.getByText("Secret plan")).toHaveCount(0);
    await b.getByRole("button", { name: "Accept and join" }).click();
    await expect(b).toHaveURL(new RegExp(`/friends/${ada.id}$`));
    await expect(b.getByRole("main").getByText("Thesis writing")).toBeVisible();

    // Ada's Friends page updates by itself (Realtime), and Ben's day shows only as Busy.
    await expect(a.getByRole("button", { name: /^Ben/ })).toBeVisible({ timeout: 20_000 });
    await expect(a.getByRole("main").getByText("Busy", { exact: true })).toBeVisible();
    await expect(a.getByText("Secret plan")).toHaveCount(0);

    // The used link no longer works; Ada has a new one.
    await b.goto(path);
    await expect(b.getByRole("heading", { name: "You're already partners" })).toBeVisible();
    await expect(a.getByTestId("invite-link").filter({ visible: true })).not.toHaveText(new RegExp(`${path}$`));

    // Ben removes Ada; Ada's page goes back to the empty state by itself.
    await b.goto(`/friends/${ada.id}`);
    await b.getByRole("button", { name: "More options" }).click();
    await b.getByRole("button", { name: "Remove Ada as a partner" }).click();
    await b.getByRole("button", { name: "Remove partner" }).click();
    await expect(b).toHaveURL(/\/friends$/);
    await expect(b.getByRole("heading", { name: "Plans stick better with a partner" })).toBeVisible();
    await expect(a.getByRole("heading", { name: "Plans stick better with a partner" })).toBeVisible({ timeout: 20_000 });

    await a.context().close();
    await b.context().close();
  } finally {
    await deleteTestUser(ada.id);
    await deleteTestUser(ben.id);
  }
});

test("a wrong invite link says so", async ({ page }) => {
  await page.goto("/join/zzzzzzzzzz");
  await expect(page.getByRole("heading", { name: "This invite link doesn't work" })).toBeVisible();
});

/** The task names `email` (signed in for real, so the privacy rules apply) gets for a partner's day. */
async function partnerDayTitles(email: string, partnerId: string, day: string): Promise<string[]> {
  const post = async (path: string, body: unknown, token?: string) => {
    const res = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + path, {
      method: "POST",
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
    return res.json();
  };
  const { access_token } = await post("/auth/v1/token?grant_type=password", { email, password: PASSWORD });
  const rows: { title: string }[] = await post("/rest/v1/rpc/get_partner_day", { partner_id: partnerId, day }, access_token);
  return rows.map((r) => r.title);
}
