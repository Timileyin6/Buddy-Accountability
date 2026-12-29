import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { api, today } from "./auth-helpers";
import { expect, saved, test } from "./fixtures";

/**
 * The planning assistant, on phone and desktop. Plans are put in the database directly and the
 * AI's answers are faked, so these tests use none of the free AI requests. Keep and Undo are real.
 */
test.use({ seeded: true });

type Row = { title: string; start_at: string };

/** A pending plan for tomorrow (the server uses the real date): adds Essay, moves Dentist to 11 (clear of the weekday Literature review). */
async function seedPlan(userId: string) {
  const [dentist] = await api<{ id: string }[]>("/rest/v1/tasks?select=id", {
    method: "POST",
    prefer: "return=representation",
    body: { user_id: userId, title: "Dentist", start_at: today(15, 1).toISOString(), end_at: today(16, 1).toISOString() },
  });
  const d = today(15, 1);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const base = { repeating: false, category_id: null, color: "#E0A100", is_private: false, overlap_ok: false };
  await api("/rest/v1/rpc/save_ai_reply", {
    method: "POST",
    body: {
      p_user: userId,
      p_message: "Plan my essay",
      p_reply: "Here's a plan:",
      p_changes: [
        { ...base, type: "add", task_id: randomUUID(), occurrence_date: null, from_start: null, from_end: null, title: "Essay", start_at: today(9, 1).toISOString(), end_at: today(10, 1).toISOString() },
        { ...base, type: "move", task_id: dentist.id, occurrence_date: date, from_start: today(15, 1).toISOString(), from_end: today(16, 1).toISOString(), title: "Dentist", start_at: today(11, 1).toISOString(), end_at: today(12, 1).toISOString() },
      ],
    },
  });
}

async function plannedHours(userId: string): Promise<string[]> {
  const rows = await api<Row[]>(`/rest/v1/tasks?select=title,start_at&user_id=eq.${userId}&title=in.(Essay,Dentist)&order=start_at`);
  return rows.map((r) => `${r.title} ${new Date(r.start_at).getHours()}`);
}

async function openChat(page: Page, project: string) {
  await page.goto("/");
  if (project === "desktop") return page.getByRole("complementary", { name: "Plan with AI" });
  await page.getByRole("button", { name: "Plan with AI" }).click();
  return page.getByRole("dialog", { name: "Planning assistant" });
}

test("Keep applies a plan and Undo puts everything back, also after a reload", async ({ page, seededUser }, info) => {
  const id = seededUser!.id;
  await seedPlan(id);
  let chat = await openChat(page, info.project.name);
  await expect(chat).toContainText("Here's a plan:");
  await expect(chat).toContainText("Dentist (moved)");
  expect(await plannedHours(id)).toEqual(["Dentist 15"]);

  await chat.getByRole("button", { name: "Keep" }).click();
  await expect(chat.getByRole("button", { name: "Keep" })).toBeDisabled();
  await saved(page);
  await expect.poll(() => plannedHours(id)).toEqual(["Essay 9", "Dentist 11"]);

  chat = await openChat(page, info.project.name);
  await expect(chat.getByRole("button", { name: "Keep" })).toBeDisabled();
  // The phone also has the "Undo changes" chip, which undoes the last kept plan.
  await chat.getByRole("button", { name: info.project.name === "phone" ? "Undo changes" : "Undo", exact: true }).click();
  await expect(chat.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await saved(page);
  await expect.poll(() => plannedHours(id)).toEqual(["Dentist 15"]);
});

test("Keep refuses a plan that no longer fits", async ({ page, seededUser }, info) => {
  const id = seededUser!.id;
  await seedPlan(id);
  const chat = await openChat(page, info.project.name);
  await api("/rest/v1/tasks", { method: "POST", body: { user_id: id, title: "Call", start_at: today(9.5, 1).toISOString(), end_at: today(10, 1).toISOString() } });
  await chat.getByRole("button", { name: "Keep" }).click();
  await expect(chat).toContainText("Your calendar has changed since this plan was made");
  expect(await plannedHours(id)).toEqual(["Dentist 15"]);
});

test("Find free time answers without the AI and is still there after a reload", async ({ page }, info) => {
  let chat = await openChat(page, info.project.name);
  await expect(chat).toContainText("Tell me what you need to get done");
  await chat.getByRole("button", { name: "Find free time" }).click();
  await expect(chat).toContainText(/free hours in the next 7 days/);
  chat = await openChat(page, info.project.name);
  await expect(chat).toContainText(/free hours in the next 7 days/);
});

test("a busy assistant says so, and the message box still works", async ({ page }, info) => {
  await page.route("**/api/assistant", (route) => route.fulfill({ status: 429, json: { error: "The assistant is busy. Try again in a minute." } }));
  const chat = await openChat(page, info.project.name);
  await chat.getByLabel("Message").fill("Plan my essay");
  await chat.getByRole("button", { name: "Send" }).click();
  await expect(chat).toContainText("Plan my essay");
  await expect(chat).toContainText("The assistant is busy. Try again in a minute.");
  await expect(chat.getByLabel("Message")).toHaveValue("");
});
