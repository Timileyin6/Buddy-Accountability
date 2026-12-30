/** What each task action writes (DESIGN_SPEC → Repeating tasks). */
import { describe, expect, it } from "vitest";
import { dayBefore, onlyTimeChanged, planDelete, planEdit, planExtend, planSetDone, plannedStart, ruleColumns } from "./task-plans";
import type { RepeatRule, TaskEdit, TaskView } from "./types";

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const iso = (d: Date) => d.toISOString();
const WEEKDAYS: RepeatRule = { freq: "weekdays", interval: 1, days: [], until: null };
const NONE: RepeatRule = { freq: "none", interval: 1, days: [], until: null };
const ctx = { userId: "u1", newId: "new" };

/** A weekdays series starting Mon 14 Dec 9:00–10:00, opened on day `day` (or a one-off task). */
function task(day: number, opts: Partial<TaskView> = {}): TaskView {
  const date = `2026-12-${String(day).padStart(2, "0")}`;
  return {
    id: `t1_${date}`,
    taskId: "t1",
    occurrenceDate: date,
    title: "Literature review",
    categoryId: "c1",
    start: at(day, 9),
    end: at(day, 10),
    done: false,
    repeat: "weekdays",
    rule: WEEKDAYS,
    seriesStart: at(14, 9),
    seriesEnd: at(14, 10),
    reminderMinutes: 10,
    isPrivate: false,
    steps: [],
    notes: "",
    category: { id: "c1", name: "Research", color: "#4F7CFF" },
    ...opts,
  };
}

function edit(t: TaskView, change: Partial<TaskEdit>): TaskEdit {
  return { title: t.title, categoryId: t.categoryId, start: t.start, end: t.end, notes: t.notes, isPrivate: t.isPrivate, rule: t.rule, ...change };
}

describe("one-off tasks", () => {
  const one = task(14, { repeat: "none", rule: NONE });

  it("Mark as done sets the task's status", () => {
    expect(planSetDone(one, true, at(14, 9, 30))).toEqual([
      { op: "updateTask", id: "t1", values: { status: "done", completed_at: iso(at(14, 9, 30)) } },
    ]);
    expect(planSetDone(one, false, at(14, 9, 30))).toEqual([
      { op: "updateTask", id: "t1", values: { status: "todo", completed_at: null } },
    ]);
  });

  it("+15 min moves the end", () => {
    expect(planExtend(one, 15)).toEqual([{ op: "updateTask", id: "t1", values: { end_at: iso(at(14, 10, 15)) } }]);
  });

  it("an edit updates the row, whatever the scope", () => {
    const w = planEdit(one, edit(one, { title: "New", start: at(15, 11), end: at(15, 12) }), "one", ctx);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ op: "updateTask", id: "t1", values: { title: "New", start_at: iso(at(15, 11)), end_at: iso(at(15, 12)), repeat_freq: "none" } });
  });

  it("an edit can make it private, and shared again", () => {
    expect(planEdit(one, edit(one, { isPrivate: true }), "all", ctx)[0]).toMatchObject({ op: "updateTask", values: { is_private: true } });
    const hidden = task(14, { repeat: "none", rule: NONE, isPrivate: true });
    expect(planEdit(hidden, edit(hidden, { isPrivate: false }), "all", ctx)[0]).toMatchObject({ values: { is_private: false } });
  });

  it("an edit can make it repeat", () => {
    const w = planEdit(one, edit(one, { rule: WEEKDAYS }), "all", ctx);
    expect(w[0]).toMatchObject({ op: "updateTask", values: { repeat_freq: "weekdays", repeat_interval: 1, repeat_days: null } });
  });

  it("delete removes the row", () => {
    expect(planDelete(one, "one")).toEqual([{ op: "deleteTask", id: "t1" }]);
  });
});

describe("repeating tasks: one day only", () => {
  it("Mark as done writes that day's exception, not the series", () => {
    expect(planSetDone(task(16), true, at(16, 10))).toEqual([
      { op: "upsertException", row: { task_id: "t1", occurrence_date: "2026-12-16", status: "done", completed_at: iso(at(16, 10)) } },
    ]);
  });

  it("+15 min moves only that day", () => {
    expect(planExtend(task(16), 15)).toEqual([
      { op: "upsertException", row: { task_id: "t1", occurrence_date: "2026-12-16", moved_start: iso(at(16, 9)), moved_end: iso(at(16, 10, 15)) } },
    ]);
  });

  it("+15 min on a day already moved keeps its moved start", () => {
    const moved = task(16, { start: at(16, 11), end: at(16, 12) });
    expect(planExtend(moved, 15)[0]).toMatchObject({ row: { moved_start: iso(at(16, 11)), moved_end: iso(at(16, 12, 15)) } });
  });

  it("edit This one moves that day, keeping its planned date", () => {
    const t = task(16);
    expect(planEdit(t, edit(t, { start: at(17, 14), end: at(17, 15) }), "one", ctx)).toEqual([
      { op: "upsertException", row: { task_id: "t1", occurrence_date: "2026-12-16", moved_start: iso(at(17, 14)), moved_end: iso(at(17, 15)) } },
    ]);
  });

  it("delete This one skips that day", () => {
    expect(planDelete(task(16), "one")).toEqual([
      { op: "upsertException", row: { task_id: "t1", occurrence_date: "2026-12-16", status: "skipped", moved_start: null, moved_end: null } },
    ]);
  });
});

describe("repeating tasks: This and future", () => {
  it("edit ends the old series the day before and starts a new one with the steps", () => {
    const t = task(16);
    const w = planEdit(t, edit(t, { title: "Thesis", start: at(16, 10), end: at(16, 11) }), "future", ctx);
    expect(w).toEqual([
      { op: "updateTask", id: "t1", values: { repeat_until: "2026-12-15" } },
      { op: "deleteExceptionsFrom", taskId: "t1", from: "2026-12-16" },
      {
        op: "insertTask",
        row: {
          id: "new",
          user_id: "u1",
          title: "Thesis",
          category_id: "c1",
          notes: "",
          start_at: iso(at(16, 10)),
          end_at: iso(at(16, 11)),
          reminder_minutes: 10,
          is_private: false,
          repeat_freq: "weekdays",
          repeat_interval: 1,
          repeat_days: null,
          repeat_until: null,
        },
      },
      { op: "copySteps", from: "t1", to: "new" },
    ]);
  });

  it("from the first day it is the same as All", () => {
    const t = task(14);
    const w = planEdit(t, edit(t, { title: "Thesis" }), "future", ctx);
    expect(w).toEqual([
      {
        op: "updateTask",
        id: "t1",
        values: expect.objectContaining({ title: "Thesis", start_at: iso(at(14, 9)), end_at: iso(at(14, 10)) }),
      },
    ]);
  });

  it("delete ends the series the day before", () => {
    expect(planDelete(task(16), "future")).toEqual([
      { op: "updateTask", id: "t1", values: { repeat_until: "2026-12-15" } },
      { op: "deleteExceptionsFrom", taskId: "t1", from: "2026-12-16" },
    ]);
  });

  it("delete from the first day removes the whole task", () => {
    expect(planDelete(task(14), "future")).toEqual([{ op: "deleteTask", id: "t1" }]);
  });
});

describe("repeating tasks: All", () => {
  it("a new time on any day moves the whole series to that time, with the new length", () => {
    const t = task(17);
    const w = planEdit(t, edit(t, { start: at(17, 10, 30), end: at(17, 12) }), "all", ctx);
    expect(w).toEqual([
      {
        op: "updateTask",
        id: "t1",
        values: expect.objectContaining({ start_at: iso(at(14, 10, 30)), end_at: iso(at(14, 12)) }),
      },
    ]);
  });

  it("uses the planned time even when that day was moved", () => {
    // Thursday was moved to 3 PM; saving All at 3 PM moves the series to 3 PM.
    const t = task(17, { start: at(17, 15), end: at(17, 16) });
    const w = planEdit(t, edit(t, {}), "all", ctx);
    expect(w[0]).toMatchObject({ values: { start_at: iso(at(14, 15)), end_at: iso(at(14, 16)) } });
  });

  it("stopping the repeat keeps just this day", () => {
    const t = task(17, { done: true });
    expect(planEdit(t, edit(t, { rule: NONE }), "all", ctx)).toEqual([
      {
        op: "updateTask",
        id: "t1",
        values: expect.objectContaining({ start_at: iso(at(17, 9)), repeat_freq: "none", repeat_until: null, status: "done" }),
      },
      { op: "deleteExceptionsFrom", taskId: "t1", from: "0001-01-01" },
    ]);
  });

  it("delete removes the row (its steps and exceptions go with it)", () => {
    expect(planDelete(task(17), "all")).toEqual([{ op: "deleteTask", id: "t1" }]);
  });
});

describe("helpers", () => {
  it("dayBefore crosses months and years", () => {
    expect(dayBefore("2027-01-01")).toBe("2026-12-31");
    expect(dayBefore("2028-03-01")).toBe("2028-02-29");
  });

  it("plannedStart is the day's date at the series' time", () => {
    expect(plannedStart(task(18, { start: at(18, 16) }))).toEqual(at(18, 9));
  });

  it("weekly always has a day: the start's weekday if none are chosen", () => {
    expect(ruleColumns({ freq: "weekly", interval: 2, days: [], until: null }, at(16, 9))).toEqual({
      repeat_freq: "weekly",
      repeat_interval: 2,
      repeat_days: [3],
      repeat_until: null,
    });
    expect(ruleColumns({ freq: "weekly", interval: 1, days: [5, 1, 1], until: "2027-03-01" }, at(16, 9)).repeat_days).toEqual([1, 5]);
  });

  it("This one is offered only when just the date or time changed", () => {
    const t = task(16);
    expect(onlyTimeChanged(t, edit(t, { start: at(16, 11), end: at(16, 12) }))).toBe(true);
    expect(onlyTimeChanged(t, edit(t, { title: "Other" }))).toBe(false);
    expect(onlyTimeChanged(t, edit(t, { notes: "x" }))).toBe(false);
    expect(onlyTimeChanged(t, edit(t, { rule: { ...WEEKDAYS, until: "2027-01-31" } }))).toBe(false);
  });
});

describe("Private on a repeating task", () => {
  const t = task(16);
  const hide = edit(t, { isPrivate: true });

  it("is saved for this and future days, or all, but can't be saved for one day", () => {
    expect(onlyTimeChanged(t, hide)).toBe(false);
    expect(planEdit(t, hide, "all", ctx)[0]).toMatchObject({ op: "updateTask", id: "t1", values: { is_private: true } });
    const future = planEdit(t, hide, "future", ctx);
    expect(future[0]).toEqual({ op: "updateTask", id: "t1", values: { repeat_until: "2026-12-15" } }); // earlier days stay as they were
    expect(future.find((w) => w.op === "insertTask")).toMatchObject({ row: { id: "new", is_private: true } });
  });
});
