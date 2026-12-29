/** Database rows → the shapes the screens use. */
import { describe, expect, it } from "vitest";
import {
  countByCategory,
  hourLabel,
  timeOfLabel,
  mergeOccs,
  NO_CATEGORY,
  occurrenceKey,
  parseOccurrenceKey,
  profilePatch,
  settingsFromProfile,
  timezoneToSave,
  toTaskViews,
  type ProfileRow,
  type TaskRowWithSteps,
} from "./rows";

const ID = "6f1c2c1e-0000-4000-8000-000000000001";

function row(over: Partial<TaskRowWithSteps> = {}): TaskRowWithSteps {
  return {
    id: ID,
    user_id: "u1",
    category_id: "c1",
    title: "Literature review",
    notes: "Papers from 2023",
    start_at: "2026-12-14T11:30:00Z",
    end_at: "2026-12-14T12:30:00Z",
    repeat_freq: "weekdays",
    repeat_interval: 1,
    repeat_days: null,
    repeat_until: null,
    reminder_minutes: 10,
    is_private: false,
    status: "todo",
    completed_at: null,
    created_at: "2026-12-01T00:00:00Z",
    task_steps: [
      { id: "s2", task_id: ID, label: "Skim abstracts", done: false, position: 1 },
      { id: "s1", task_id: ID, label: "Pick 5 papers", done: true, position: 0 },
    ],
    ...over,
  };
}

const categories = [{ id: "c1", name: "Research", color: "#4F7CFF" }];

describe("occurrence keys", () => {
  it("round-trips a task id and a date", () => {
    const key = occurrenceKey(ID, "2026-12-16");
    expect(key).toBe(`${ID}_2026-12-16`);
    expect(parseOccurrenceKey(key)).toEqual({ taskId: ID, date: "2026-12-16" });
  });

  it("reads a plain task id as having no date", () => {
    expect(parseOccurrenceKey(ID)).toEqual({ taskId: ID, date: null });
  });
});

describe("toTaskViews", () => {
  const occs = [
    { task_id: ID, occurrence_date: "2026-12-15", start_at: "2026-12-15T11:30:00Z", end_at: "2026-12-15T12:30:00Z", status: "done" },
    // Monday moved to the afternoon
    { task_id: ID, occurrence_date: "2026-12-14", start_at: "2026-12-14T15:00:00Z", end_at: "2026-12-14T16:00:00Z", status: "todo" },
  ];

  it("joins each occurrence with its task and category, in time order", () => {
    const [mon, tue] = toTaskViews(occs, { [ID]: row() }, categories);
    expect(mon).toMatchObject({
      id: `${ID}_2026-12-14`,
      taskId: ID,
      occurrenceDate: "2026-12-14",
      title: "Literature review",
      done: false,
      repeat: "weekdays",
      category: categories[0],
    });
    expect(mon.start).toEqual(new Date("2026-12-14T15:00:00Z"));
    expect(mon.seriesStart).toEqual(new Date("2026-12-14T11:30:00Z"));
    expect(tue.done).toBe(true);
  });

  it("orders steps by position", () => {
    const [t] = toTaskViews(occs, { [ID]: row() }, categories);
    expect(t.steps.map((s) => s.label)).toEqual(["Pick 5 papers", "Skim abstracts"]);
  });

  it("shows a task whose category was deleted as 'No category'", () => {
    const [t] = toTaskViews(occs, { [ID]: row({ category_id: null }) }, categories);
    expect(t.category).toEqual(NO_CATEGORY);
  });

  it("leaves out an occurrence whose task row is missing", () => {
    expect(toTaskViews(occs, {}, categories)).toEqual([]);
  });

  it("counts each task once per category, repeating or not", () => {
    expect(countByCategory({ a: { category_id: "c1" }, b: { category_id: "c1" }, c: { category_id: null } })).toEqual({ c1: 2 });
  });
});

describe("settings", () => {
  it("writes working hours like the designs", () => {
    expect(hourLabel("08:00:00")).toBe("8 AM");
    expect(hourLabel("20:00:00")).toBe("8 PM");
    expect(hourLabel("12:30:00")).toBe("12:30 PM");
    expect(hourLabel("00:00:00")).toBe("12 AM");
  });

  it("reads the profile row", () => {
    const p = {
      name: "Fiyin",
      email: "f@example.com",
      location: null,
      created_at: "2026-10-02T09:00:00Z",
      week_start: "sun",
      default_task_minutes: 45,
      work_start: "08:00:00",
      work_end: "20:00:00",
      auto_buffer: true,
      share_level: "busy",
      ai_learning: false,
      notify_reminders: true,
      default_reminder_minutes: 15,
      notify_morning_summary: false,
      notify_friend_activity: true,
      notify_weekly_summary: true,
      notify_streak_alerts: false,
    } as ProfileRow;
    expect(settingsFromProfile(p)).toMatchObject({
      name: "Fiyin",
      location: "",
      memberSince: "Oct 2026",
      weekStart: "sun",
      defaultTaskMinutes: 45,
      workStart: "8 AM",
      autoBuffer: true,
      shareLevel: "busy",
      reminderMinutes: 15,
      morningSummary: false,
      streakAlerts: false,
    });
  });

  it("saves only the columns that changed, never the email", () => {
    expect(profilePatch({ autoBuffer: true, defaultTaskMinutes: 90, name: "X", email: "y@z" })).toEqual({
      name: "X",
      auto_buffer: true,
      default_task_minutes: 90,
    });
  });
});

describe("mergeOccs", () => {
  const occ = (task_id: string, occurrence_date: string, status = "todo") => ({
    task_id,
    occurrence_date,
    start_at: `${occurrence_date}T09:00:00Z`,
    end_at: `${occurrence_date}T10:00:00Z`,
    status,
  });
  it("keeps one row per task and day when two loaded months both return it", () => {
    const merged = mergeOccs([occ("a", "2026-12-31"), occ("b", "2026-12-30")], [occ("a", "2026-12-31", "done"), occ("a", "2027-01-01")]);
    expect(merged).toHaveLength(3);
    expect(merged.find((o) => o.occurrence_date === "2026-12-31")?.status).toBe("done");
  });
});

describe("timezoneToSave (the profile follows the device)", () => {
  it("saves the device's timezone when the profile has another (e.g. UTC after Google sign-up)", () => {
    expect(timezoneToSave("UTC", "Africa/Lagos")).toBe("Africa/Lagos");
  });
  it("saves nothing when they match or the device doesn't say", () => {
    expect(timezoneToSave("Africa/Lagos", "Africa/Lagos")).toBeNull();
    expect(timezoneToSave("UTC", "")).toBeNull();
  });
});

describe("settings that are saved (Phase 14)", () => {
  it("turns hour labels back into times, both ways", () => {
    for (const t of ["00:00", "08:00", "12:00", "12:30", "17:30", "23:59"]) expect(timeOfLabel(hourLabel(t))).toBe(t);
    expect(timeOfLabel("noon")).toBeNull();
    expect(timeOfLabel("13 PM")).toBeNull();
  });

  it("saves the name and working hours", () => {
    expect(profilePatch({ name: "Ada", workStart: "9 AM", workEnd: "5:30 PM" })).toEqual({
      name: "Ada",
      work_start: "09:00",
      work_end: "17:30",
    });
  });
});
