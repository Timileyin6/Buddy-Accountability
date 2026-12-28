import { describe, expect, it } from "vitest";
import { toAppNotifications, whenLabel, type NotificationRow } from "./notifications";
import { keyBytes } from "./push";

// Local times (the tests run in the machine's timezone, like the app).
const now = new Date(2027, 0, 6, 15, 0); // Wed 6 Jan 2027, 3:00 PM

const row = (over: Partial<NotificationRow> & { payload?: object }): NotificationRow => ({
  id: "n1",
  type: "streak",
  payload: { days: 5, text: "You hit a 5-day streak. Keep it going tomorrow." },
  read_at: null,
  snoozed_until: null,
  acted_at: null,
  created_at: new Date(2027, 0, 6, 13, 5).toISOString(),
  ...over,
});

describe("whenLabel", () => {
  it("shows a time today, Yesterday, a weekday this past week, then a date", () => {
    expect(whenLabel(new Date(2027, 0, 6, 16, 50), now)).toBe("4:50 PM");
    expect(whenLabel(new Date(2027, 0, 6, 0, 1), now)).toBe("12:01 AM");
    expect(whenLabel(new Date(2027, 0, 5, 23, 59), now)).toBe("Yesterday");
    expect(whenLabel(new Date(2027, 0, 3, 18, 0), now)).toBe("Sun");
    expect(whenLabel(new Date(2026, 11, 30, 9, 0), now)).toBe("Dec 30");
  });
});

describe("toAppNotifications", () => {
  it("groups into Today and Earlier, newest first, with unread from read_at", () => {
    const list = toAppNotifications(
      [
        row({ id: "old", created_at: new Date(2027, 0, 4, 9).toISOString(), read_at: "2027-01-04T10:00:00Z" }),
        row({ id: "new", created_at: new Date(2027, 0, 6, 14).toISOString() }),
        row({ id: "mid", created_at: new Date(2027, 0, 6, 9).toISOString() }),
      ],
      now,
    );
    expect(list.map((n) => [n.id, n.group, n.unread])).toEqual([
      ["new", "Today", true],
      ["mid", "Today", true],
      ["old", "Earlier", false],
    ]);
  });

  it("reminders: the task's letter and colour, Start / Snooze until one is used", () => {
    const payload = { task_id: "t1", title: "gym", color: "#22B07D", text: "Gym starts in 10 minutes." };
    const [n] = toAppNotifications([row({ type: "reminder", payload })], now);
    expect(n).toMatchObject({ mark: "G", color: "#22B07D", text: "Gym starts in 10 minutes.", taskId: "t1", actions: ["Start", "Snooze 15 min"] });
    const [used] = toAppNotifications([row({ type: "reminder", payload, acted_at: "2027-01-06T13:00:00Z" })], now);
    expect(used.actions).toBeUndefined();
  });

  it("hides a snoozed reminder until it comes back", () => {
    const snoozed = row({ type: "reminder", snoozed_until: new Date(2027, 0, 6, 15, 10).toISOString() });
    expect(toAppNotifications([snoozed], now)).toHaveLength(0);
    expect(toAppNotifications([snoozed], new Date(2027, 0, 6, 15, 10))).toHaveLength(1);
  });

  it("icons for each kind follow the design", () => {
    const list = toAppNotifications(
      [
        row({ id: "c", type: "cheer", payload: { from_name: "Tolu", from_color: "#4F7CFF" } }),
        row({ id: "p", type: "partner_joined", payload: { partner_name: "maya", partner_color: "#FF8A3D" } }),
        row({ id: "s", type: "streak", payload: { days: 5 } }),
        row({ id: "w", type: "weekly_summary", payload: {} }),
        row({ id: "m", type: "morning_summary", payload: { count: 4 } }),
        row({ id: "a", type: "ai_tip", payload: { text: "You have 2 free hours" } }),
      ],
      now,
    );
    const byId = Object.fromEntries(list.map((n) => [n.id, n]));
    expect(byId.c).toMatchObject({ mark: "T", color: "#4F7CFF" });
    expect(byId.p).toMatchObject({ mark: "M", color: "#FF8A3D" });
    expect(byId.s).toMatchObject({ mark: "5", color: "#E0A100" });
    expect(byId.w).toMatchObject({ mark: "AI", color: null, href: "/profile" });
    expect(byId.m).toMatchObject({ mark: "4", color: null });
    expect(byId.a).toMatchObject({ mark: "AI", actions: ["Plan it", "Not now"] });
  });
});

describe("keyBytes", () => {
  it("decodes a base64url VAPID key", () => {
    expect([...keyBytes("BAEC_w")]).toEqual([4, 1, 2, 255]);
  });
});
