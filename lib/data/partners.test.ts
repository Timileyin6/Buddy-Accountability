import { describe, expect, it } from "vitest";
import type { PartnerTaskRow } from "./db";
import {
  activityWhen,
  BUSY_COLOR,
  buildActivity,
  buildPartner,
  buildWeek,
  dayProgress,
  friendlyPartnerError,
  partnerStatus,
  partnerToday,
  progressText,
  reactionTask,
  shortTime,
  toInviteInfo,
  type PartnerListRow,
} from "./partners";

// Local times: the tests run in whatever timezone the machine has, like the app.
const at = (d: number, h: number, m = 0) => new Date(2027, 0, d, h, m).toISOString();

function fullRow(id: string, day: string, d: number, h: number, title: string, status: "todo" | "done"): PartnerTaskRow {
  return {
    task_id: id,
    occurrence_date: day,
    start_at: at(d, h),
    end_at: at(d, h + 1),
    status,
    title,
    category_name: "Research",
    color: "#4F7CFF",
  };
}

/** What get_partner_week returns for a 'busy' partner: no id, status, name or colour. */
function busyRow(day: string, d: number, h: number): PartnerTaskRow {
  return { task_id: null, occurrence_date: day, start_at: at(d, h), end_at: at(d, h + 1), status: null, title: "Busy", category_name: null, color: null };
}

const listRow = (over: Partial<PartnerListRow> = {}): PartnerListRow => ({
  partner_id: "p1",
  name: "Tolu A.",
  avatar_color: "#4F7CFF",
  since: "2026-10-03T10:00:00Z",
  streak: 12,
  today: "2027-01-04",
  their_level: "full",
  my_level: "busy",
  cheered_today: false,
  nudged_today: true,
  goal_title: "Gym 4 times this week",
  goal_target: 4,
  goal_mine: 2,
  goal_theirs: 3,
  ...over,
});

const FULL_ROWS = [
  fullRow("t1", "2027-01-04", 4, 9, "Thesis writing", "done"),
  fullRow("t2", "2027-01-04", 4, 13, "Lab meeting", "done"),
  fullRow("t3", "2027-01-04", 4, 15, "Read 2 papers", "todo"),
  fullRow("t4", "2027-01-06", 6, 10, "Data analysis", "todo"),
];

describe("buildPartner", () => {
  it("turns the list row and week into what the screens show", () => {
    const p = buildPartner(listRow(), FULL_ROWS);
    expect(p).toMatchObject({
      id: "p1",
      name: "Tolu A.",
      streak: 12,
      shareLevel: "full",
      myShareLevel: "busy",
      since: "Oct",
      goal: { title: "Gym 4 times this week", target: 4, you: 2, them: 3 },
      sent: { cheer: false, nudge: true },
    });
    expect(p.week).toHaveLength(7);
    expect(p.week[0]).toMatchObject({ date: "2027-01-04", dow: "Mon", day: 4, month: "Jan" });
    expect(p.week[0].tasks.map((t) => t.title)).toEqual(["Thesis writing", "Lab meeting", "Read 2 papers"]);
    expect(p.week[2].tasks.map((t) => t.title)).toEqual(["Data analysis"]);
    expect(p.week[6].date).toBe("2027-01-10");
  });

  it("no goal when there isn't one", () => {
    expect(buildPartner(listRow({ goal_title: null, goal_target: null }), []).goal).toBeNull();
  });

  it("a row outside the 7 days is left out rather than put on the wrong day", () => {
    const week = buildWeek("2027-01-04", [fullRow("x", "2027-01-11", 11, 9, "Later", "todo")]);
    expect(week.flatMap((d) => d.tasks)).toHaveLength(0);
  });
});

describe("privacy: busy-only partners", () => {
  const p = buildPartner(listRow({ their_level: "busy" }), [busyRow("2027-01-04", 4, 9), busyRow("2027-01-04", 4, 13)]);

  it("show grey Busy blocks with no task id and no done status", () => {
    for (const t of p.week[0].tasks) {
      expect(t).toMatchObject({ title: "Busy", color: BUSY_COLOR, taskId: null, done: null });
    }
  });

  it("progress shows busy blocks, never a done count", () => {
    expect(dayProgress(p.week[0])).toEqual({ total: 2, done: null });
    expect(progressText(partnerToday(p))).toBe("2 busy blocks");
    expect(progressText({ total: 1, done: null })).toBe("1 busy block");
  });

  it("the status line never names a task", () => {
    expect(partnerStatus(p, new Date(2027, 0, 4, 9, 30))).toBe("Busy until 10 AM");
    expect(partnerStatus(p, new Date(2027, 0, 4, 11))).toBe("Free until 1 PM");
  });

  it("cheers and nudges are never about a task", () => {
    expect(reactionTask(p, "cheer", new Date(2027, 0, 4, 12))).toBeNull();
    expect(reactionTask(p, "nudge", new Date(2027, 0, 4, 12))).toBeNull();
  });
});

describe("status line", () => {
  const p = buildPartner(listRow(), FULL_ROWS);
  it("In: <task> while one is happening", () => {
    expect(partnerStatus(p, new Date(2027, 0, 4, 13, 20))).toBe("In: Lab meeting");
  });
  it("Free until the next task", () => {
    expect(partnerStatus(p, new Date(2027, 0, 4, 14, 0))).toBe("Free until 3 PM");
  });
  it("No task right now after the last one, or on an empty day", () => {
    expect(partnerStatus(p, new Date(2027, 0, 4, 18))).toBe("No task right now");
    expect(partnerStatus(p, new Date(2027, 0, 5, 12))).toBe("No task right now");
  });
});

describe("progress", () => {
  it("counts done tasks", () => {
    const p = buildPartner(listRow(), FULL_ROWS);
    expect(partnerToday(p)).toMatchObject({ total: 3, done: 2 });
    expect(progressText(partnerToday(p))).toBe("2 of 3 done");
    expect(progressText(partnerToday(p), "short")).toBe("2 of 3");
    expect(dayProgress(p.week[1])).toEqual({ total: 0, done: 0 });
  });
});

describe("reaction task", () => {
  const p = buildPartner(listRow(), FULL_ROWS);
  it("a cheer is for the latest finished task, a nudge for the current or next not done", () => {
    expect(reactionTask(p, "cheer", new Date(2027, 0, 4, 14))).toBe("t2");
    expect(reactionTask(p, "nudge", new Date(2027, 0, 4, 14))).toBe("t3");
    expect(reactionTask(p, "nudge", new Date(2027, 0, 4, 18))).toBeNull();
  });
});

describe("activity feed", () => {
  const now = new Date(2027, 0, 4, 16);
  it("writes each kind as the design does", () => {
    const items = buildActivity(
      [
        { kind: "finished", partner_id: "p1", partner_name: "Tolu A.", partner_color: "#4F7CFF", task_title: "Lab meeting", at: at(4, 14, 5) },
        { kind: "cheer", partner_id: "p2", partner_name: "Kemi O.", partner_color: "#22B07D", task_title: "Gym", at: at(4, 13, 31) },
        { kind: "nudge", partner_id: "p2", partner_name: "Kemi O.", partner_color: "#22B07D", task_title: "CFA reading", at: at(3, 11) },
        { kind: "nudge", partner_id: "p2", partner_name: "Kemi O.", partner_color: "#22B07D", task_title: null, at: at(1, 11) },
        { kind: "joined", partner_id: "p3", partner_name: "Maya", partner_color: "#FF8A3D", task_title: null, at: at(1, 9) },
      ],
      now,
    );
    expect(items.map((i) => `${i.text} · ${i.when}`)).toEqual([
      "Tolu finished Lab meeting · 2:05 PM",
      "Kemi cheered you on · 1:31 PM",
      "Kemi nudged you about CFA reading · Yesterday",
      "Kemi nudged you · Jan 1",
      "You and Maya are now partners · Jan 1",
    ]);
  });

  it("time labels", () => {
    expect(activityWhen(new Date(2027, 0, 4, 9, 0), now)).toBe("9:00 AM");
    expect(shortTime(new Date(2027, 0, 4, 15, 30))).toBe("3:30 PM");
  });
});

describe("invites", () => {
  it("reads get_invite's row", () => {
    expect(toInviteInfo(undefined)).toEqual({ state: "missing" });
    expect(toInviteInfo({ state: "missing", inviter_id: null, inviter_name: null, inviter_color: null })).toEqual({ state: "missing" });
    expect(toInviteInfo({ state: "expired", inviter_id: "u1", inviter_name: "Tolu A.", inviter_color: "#22B07D" })).toEqual({
      state: "expired",
      inviterId: "u1",
      inviterName: "Tolu A.",
      inviterColor: "#22B07D",
    });
  });

  it("database error codes become friendly messages", () => {
    expect(friendlyPartnerError("invite_used", "x")).toMatch(/already used/);
    expect(friendlyPartnerError('P0001: already_sent', "x")).toMatch(/already sent/);
    expect(friendlyPartnerError("network down", "Try again.")).toBe("Try again.");
  });
});
