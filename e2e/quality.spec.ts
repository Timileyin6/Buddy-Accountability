import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { api } from "./auth-helpers";
import { expect, saved, test } from "./fixtures";

// Phase 15: accessibility rules on every main page, no lost saves, security headers.

const AXE = readFileSync("node_modules/axe-core/axe.min.js", "utf8");

/** Breaks of the accessibility rules on the page as it is now. */
async function problems(page: Page): Promise<string[]> {
  await page.evaluate(AXE);
  return page.evaluate(async () => {
    const { axe } = window as unknown as { axe: { run(el: Document, o: object): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } };
    const { violations } = await axe.run(document, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
      rules: {
        // Colours follow the designs (owner's decision, 2026-12-14).
        "color-contrast": { enabled: false },
        // Counts text that is hidden from screen readers, such as the tiny dates in the Year view.
        "label-content-name-mismatch": { enabled: false },
      },
    });
    return violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`);
  });
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first();

test.describe("signed in", () => {
  test.use({ seeded: true });

  test("every main page follows the accessibility rules", async ({ page, seededUser }, info) => {
    test.setTimeout(120_000);
    const task = `/tasks/${seededUser!.ids["Literature review"]}_2026-12-14`;
    const add = info.project.name === "phone" ? "Add task" : "New task";
    const pages: [path: string, open?: string][] = [
      ["/"], ["/", add], ["/calendar?view=year"], ["/calendar?view=month"], ["/calendar?view=week"], ["/calendar?view=day"],
      ["/friends"], ["/profile"], [task], [task, "Edit"], [`${task}/focus`], ["/tasks/not-a-task"], ["/notifications"], ["/settings"],
      ["/settings/colours"], ["/join/k7m2q9xd4p"], ["/friends/not-a-partner"], ["/not-a-page"],
    ];
    for (const [path, open] of pages) {
      await page.goto(path);
      await expect(page.getByRole("heading").filter({ visible: true }).first()).toBeVisible();
      if (open) {
        await button(page, open).click();
        await expect(page.getByRole("dialog").last()).toBeVisible();
      }
      expect.soft(await problems(page), `${path} ${open ?? ""}`).toEqual([]);
      await saved(page);
    }
  });

  test("leaving while a change is being saved asks first, and the change isn't lost", async ({ page, seededUser }) => {
    const id = seededUser!.ids["UPS class"];
    await page.goto(`/tasks/${id}_2026-12-14`);
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route(/\/rest\/v1\/tasks\?id=/, async (r) => {
      await held;
      await r.continue();
    });
    // On desktop the task opens in a window over Home, which has its own "Mark as done".
    await page.getByRole("button", { name: "Mark as done", exact: true }).filter({ visible: true }).last().click();
    let asked = "";
    page.once("dialog", (d) => {
      asked = d.type();
      void d.dismiss();
    });
    // Closing the tab, as a person would: "Leave site?" → stay.
    await page.close({ runBeforeUnload: true });
    await expect.poll(() => asked).toBe("beforeunload");
    release();
    await saved(page);
    const [row] = await api<{ status: string }[]>(`/rest/v1/tasks?select=status&id=eq.${id}`);
    expect(row.status).toBe("done");
  });

  test("two categories of the same colour can each be chosen", async ({ page, seededUser }, info) => {
    await api("/rest/v1/categories", { method: "POST", body: { user_id: seededUser!.id, name: "Reading", color: "#4F7CFF", position: 9 } });
    await page.goto("/");
    await button(page, info.project.name === "phone" ? "Add task" : "New task").click();
    const sheet = page.getByRole("dialog", { name: "New task" });
    await sheet.getByLabel("Task name").fill("Novel");
    await sheet.getByRole("radio", { name: "Reading" }).click();
    await expect(sheet.getByRole("radio", { name: "Reading" })).toBeChecked();
    await expect(sheet.getByRole("radio", { name: "Research" })).not.toBeChecked();
    await sheet.getByRole("button", { name: "Save task" }).click();
    await saved(page);
    const rows = await api<{ categories: { name: string } }[]>(`/rest/v1/tasks?select=categories(name)&title=eq.Novel&user_id=eq.${seededUser!.id}`);
    expect(rows).toEqual([{ categories: { name: "Reading" } }]);
  });
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("Sign in and Forgot password follow the accessibility rules", async ({ page }) => {
    for (const path of ["/sign-in", "/forgot-password"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect.soft(await problems(page), path).toEqual([]);
    }
  });

  test("Sign in shows before the page's code has run, and keeps what was typed", async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route(/\/_next\/static\/chunks\/.*\.js/, async (r) => {
      await held;
      await r.continue();
    });
    await page.goto("/sign-in?error=cancelled", { waitUntil: "commit" });
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByText("Google sign-in was cancelled.")).toBeVisible();
    const submit = page.locator("form#auth ~ button[type=submit]");
    await expect(submit).toBeDisabled();
    await page.getByLabel("Email", { exact: true }).fill("early@bird.com");
    release();
    await expect(submit).toBeEnabled();
    await expect(page.getByLabel("Email", { exact: true })).toHaveValue("early@bird.com");
    await submit.click();
    await expect(page.getByText("Please enter your password.")).toBeVisible(); // so the email was taken in
  });

  test("pages carry the security headers", async ({ request }) => {
    const headers = (await request.get("/sign-in")).headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["x-powered-by"]).toBeUndefined();
  });
});
