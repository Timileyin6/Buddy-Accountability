import { describe, expect, it } from "vitest";
import { newEmailProblem } from "./account";
import { hasPassword } from "./auth-rules";
import { buildExport, exportFileName, type ExportRows } from "./export";

describe("newEmailProblem", () => {
  it("wants a real email, typed the same twice, that isn't the current one", () => {
    expect(newEmailProblem("a@b.co", "nope", "nope")).toBe("Please enter a valid email.");
    expect(newEmailProblem("a@b.co", "new@b.co", "nwe@b.co")).toBe("The two emails don't match.");
    expect(newEmailProblem("a@b.co", " A@B.co", "a@b.co")).toBe("That's already your email.");
    expect(newEmailProblem("a@b.co", "New@b.co ", "new@b.co")).toBeNull();
  });
});

describe("hasPassword", () => {
  it("is false for Google-only accounts", () => {
    expect(hasPassword({ identities: [{ provider: "google" }] })).toBe(false);
    expect(hasPassword({ identities: [{ provider: "google" }, { provider: "email" }] })).toBe(true);
    expect(hasPassword({})).toBe(false);
  });
});

const ME = "11111111-me";
const FRIEND = "22222222-friend";
const AT = "2026-12-29T09:00:00Z";

/** Only the columns that matter here. */
const rows = {
  profile: { id: ME, name: "Ada", email: "ada@example.com" },
  categories: [{ id: "c1", user_id: ME, name: "Study", color: "#E0A100" }],
  tasks: [
    {
      id: "t1", user_id: ME, title: "Essay", notes: "Draft", is_private: true,
      task_steps: [
        { id: "s2", task_id: "t1", label: "Second", done: false, position: 1 },
        { id: "s1", task_id: "t1", label: "First", done: true, position: 0 },
      ],
      task_exceptions: [{ task_id: "t1", occurrence_date: "2026-12-28", status: "done" }],
    },
  ],
  focus: [{ id: "f1", user_id: ME, task_id: "t1", focused_seconds: 60 }],
  partnerships: [{ id: "p1", created_at: AT }],
  partnerSettings: [{ partnership_id: "p1", share_level: "busy" }],
  goals: [{ id: "g1", partnership_id: "p1", title: "Read", target_count: 3, created_at: AT }],
  progress: [{ goal_id: "g1", week_start: "2026-12-28", count: 2 }],
  reactions: [
    { id: "r1", from_user: FRIEND, to_user: ME, kind: "cheer", task_id: "t1", created_at: AT },
    { id: "r2", from_user: ME, to_user: FRIEND, kind: "nudge", task_id: "friends-task", created_at: AT },
  ],
  invites: [],
  notifications: [
    { type: "cheer", payload: { from_id: FRIEND, from_name: "Tolu", text: "Tolu cheered you on." }, created_at: AT, read_at: null },
    { type: "streak", payload: { text: "You hit a 5-day streak." }, created_at: AT, read_at: AT },
  ],
  messages: [{ id: "m1", role: "assistant", content: "Here's a plan:", created_at: AT }],
  proposals: [{ message_id: "m1", changes: [], status: "kept", created_at: AT, decided_at: AT }],
} as unknown as ExportRows;

describe("buildExport", () => {
  const out = buildExport(rows, ME, new Date(AT));
  const text = JSON.stringify(out);

  it("has your own data, with steps in order and plans under their message", () => {
    expect(out.profile).toEqual({ name: "Ada", email: "ada@example.com" });
    expect(out.tasks[0]).toMatchObject({ title: "Essay", notes: "Draft", is_private: true });
    expect(out.tasks[0].steps.map((s) => s.label)).toEqual(["First", "Second"]);
    expect(out.tasks[0].changed_days).toEqual([{ occurrence_date: "2026-12-28", status: "done" }]);
    expect(out.partners).toEqual([{ since: AT, they_can_see: "busy" }]);
    expect(out.shared_goals[0].your_counts).toEqual([{ week_start: "2026-12-28", count: 2 }]);
    expect(out.cheers_and_nudges.map((r) => r.direction)).toEqual(["received", "sent"]);
    expect(out.notifications.map((n) => n.text)).toEqual([null, "You hit a 5-day streak."]);
    expect(out.assistant_chat[0].plans).toHaveLength(1);
  });

  it("never names a partner, or includes ids of people or of a partner's task", () => {
    expect(text).not.toMatch(/Tolu|friends-task/);
    expect(text).not.toContain(ME);
    expect(text).not.toContain(FRIEND);
  });

  it("names the file by date", () => {
    expect(exportFileName(new Date(2026, 11, 29))).toBe("buddy-data-2026-12-29.json");
  });
});
