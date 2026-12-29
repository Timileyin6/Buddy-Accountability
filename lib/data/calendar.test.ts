import { describe, expect, it } from "vitest";
import {
  dayEvents,
  hourOfLabel,
  hoursFor,
  monthDots,
  monthKeys,
  monthRuns,
  showsEmptyCalendar,
  step,
  toEvent,
  viewTitle,
  visibleRange,
  weekDates,
} from "./calendar";
import { CATEGORIES, TASKS } from "./mock";
import type { TaskView } from "./types";
import { distinctColors, monthCells } from "@/lib/utils/calendar-layout";

const day = new Date(2026, 11, 14);
const WORK = { workStart: "8 AM", workEnd: "8 PM" };

/** A task on `on` from `from` to `to` (decimal hours; `to` over 24 runs into the next day). */
function task(id: string, on: Date, from: number, to: number): TaskView {
  const at = (h: number) => new Date(on.getFullYear(), on.getMonth(), on.getDate(), Math.floor(h), Math.round((h % 1) * 60));
  const base = TASKS[0];
  return { ...base, id, taskId: id, start: at(from), end: at(to), category: CATEGORIES[0] };
}

describe("calendar views", () => {
  it("titles each view like the designs", () => {
    expect(viewTitle("year", day, "mon")).toBe("2026");
    expect(viewTitle("month", day, "mon")).toBe("December 2026");
    expect(viewTitle("week", day, "mon")).toBe("Dec 14 – 20");
    expect(viewTitle("week", new Date(2026, 11, 30), "mon")).toBe("Dec 28 – Jan 3");
    expect(viewTitle("day", day, "mon")).toBe("Mon, Dec 14");
    expect(viewTitle("week", day, "mon", true)).toBe("Dec 14 – 20, 2026");
    expect(viewTitle("day", day, "mon", true)).toBe("Monday, Dec 14");
  });

  it("titles a week that crosses into a new year on desktop", () => {
    expect(viewTitle("week", new Date(2026, 11, 30), "mon", true)).toBe("Dec 28 – Jan 3, 2027");
  });

  it("respects the week start", () => {
    expect(weekDates(day, "mon")[0]).toEqual(day);
    expect(weekDates(day, "sun")[0]).toEqual(new Date(2026, 11, 13));
    // A Sunday belongs to the week before with a Monday start, and starts its own with a Sunday start.
    const sunday = new Date(2026, 11, 20);
    expect(weekDates(sunday, "mon")[0]).toEqual(new Date(2026, 11, 14));
    expect(weekDates(sunday, "sun")[0]).toEqual(sunday);
    expect(viewTitle("week", sunday, "sun")).toBe("Dec 20 – 26");
  });

  it("lays out the month under the right weekday for each week start", () => {
    // 1 December 2026 is a Tuesday.
    expect(monthCells(2026, 11, "mon").indexOf(1)).toBe(1);
    expect(monthCells(2026, 11, "sun").indexOf(1)).toBe(2);
  });

  it("moves by the view's unit", () => {
    expect(step("month", day, 1)).toEqual(new Date(2027, 0, 1));
    expect(step("week", day, -1)).toEqual(new Date(2026, 11, 7));
    expect(step("day", day, 1)).toEqual(new Date(2026, 11, 15));
    expect(step("year", day, -1)).toEqual(new Date(2025, 11, 14));
  });

  it("moves across month and year ends without skipping a month", () => {
    expect(step("month", new Date(2027, 0, 31), 1)).toEqual(new Date(2027, 1, 1));
    expect(step("month", new Date(2027, 0, 31), -1)).toEqual(new Date(2026, 11, 1));
    expect(step("day", new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
    expect(step("week", new Date(2026, 11, 28), 1)).toEqual(new Date(2027, 0, 4));
    // 29 Feb 2028 back a year: date-fns keeps it in February.
    expect(step("year", new Date(2028, 1, 29), -1)).toEqual(new Date(2027, 1, 28));
  });

  it("gives each day at most three distinct dots", () => {
    const views = TASKS.map((t) => ({ ...t, category: CATEGORIES.find((c) => c.id === t.categoryId)! }));
    const dots = monthDots(views, 2026, 11);
    expect(distinctColors(dots[14])).toEqual(["#FF5C7A", "#A66CFF", "#4F7CFF"]);
  });
});

describe("the days each view loads", () => {
  it("Day: midnight to midnight", () => {
    expect(visibleRange("day", new Date(2026, 11, 14, 15, 30), "mon")).toEqual({
      from: new Date(2026, 11, 14),
      to: new Date(2026, 11, 15),
    });
  });

  it("Week: seven days from the week start", () => {
    expect(visibleRange("week", day, "mon")).toEqual({ from: new Date(2026, 11, 14), to: new Date(2026, 11, 21) });
    expect(visibleRange("week", day, "sun")).toEqual({ from: new Date(2026, 11, 13), to: new Date(2026, 11, 20) });
  });

  it("Month: the 1st to the 1st of the next month; Year: nothing", () => {
    expect(visibleRange("month", day, "mon")).toEqual({ from: new Date(2026, 11, 1), to: new Date(2027, 0, 1) });
    expect(visibleRange("year", day, "mon")).toBeNull();
  });

  it("names every month a range touches", () => {
    expect(monthKeys(new Date(2026, 11, 28), new Date(2027, 0, 4))).toEqual(["2026-12", "2027-01"]);
    expect(monthKeys(new Date(2026, 11, 1), new Date(2027, 0, 1))).toEqual(["2026-12"]);
  });

  it("joins months next to each other into one load", () => {
    expect(monthRuns(["2027-01", "2026-12", "2027-03", "2026-12"])).toEqual([
      { from: new Date(2026, 11, 1), to: new Date(2027, 1, 1) },
      { from: new Date(2027, 2, 1), to: new Date(2027, 3, 1) },
    ]);
    expect(monthRuns([])).toEqual([]);
  });
});

describe("blocks and grid hours", () => {
  it("reads working hours from Settings", () => {
    expect(hourOfLabel("8 AM")).toBe(8);
    expect(hourOfLabel("5:30 PM")).toBe(17);
    expect(hourOfLabel("12 AM")).toBe(0);
    expect(hourOfLabel("12 PM")).toBe(12);
    expect(hourOfLabel("noon")).toBeNull();
  });

  it("shows the working hours when every task fits", () => {
    expect(hoursFor(dayEvents([task("a", day, 10, 11)], day), WORK)).toEqual({ firstHour: 8, lastHour: 20 });
    expect(hoursFor([], WORK, 1)).toEqual({ firstHour: 8, lastHour: 21 });
    expect(hoursFor([], { workStart: "9 AM", workEnd: "5 PM" })).toEqual({ firstHour: 9, lastHour: 17 });
  });

  it("shows the whole last hour when work ends at half past", () => {
    expect(hoursFor([], { workStart: "9:30 AM", workEnd: "5:30 PM" })).toEqual({ firstHour: 9, lastHour: 18 });
    expect(hoursFor([], { workStart: "9:00 AM", workEnd: "5:00 PM" })).toEqual({ firstHour: 9, lastHour: 17 });
  });

  it("grows to fit a 6:30 AM or 10 PM task", () => {
    const events = dayEvents([task("a", day, 6.5, 7.5), task("b", day, 22, 23)], day);
    expect(hoursFor(events, WORK)).toEqual({ firstHour: 6, lastHour: 22 });
  });

  it("draws a task that runs past midnight up to midnight on its first day", () => {
    const late = task("a", day, 23, 25);
    expect(toEvent(late)).toMatchObject({ start: 23, end: 24 });
    expect(hoursFor(dayEvents([late], day), WORK)).toEqual({ firstHour: 8, lastHour: 23 });
    expect(dayEvents([late], new Date(2026, 11, 15))).toEqual([]);
  });

  it("puts overlapping tasks side by side, in time order", () => {
    const events = dayEvents([task("b", day, 10.5, 11.5), task("a", day, 10, 11), task("c", day, 13, 14)], day);
    expect(events.map((e) => [e.id, e.lane, e.lanes])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
      ["c", 0, 1],
    ]);
  });

  it("only shows the day's own tasks", () => {
    expect(dayEvents([task("a", day, 10, 11), task("b", new Date(2026, 11, 15), 10, 11)], day).map((e) => e.id)).toEqual(["a"]);
  });
});

describe("the first-run calendar", () => {
  it("shows on Month once loaded when there are no tasks at all", () => {
    expect(showsEmptyCalendar({ view: "month", preview: false, ready: true, taskCount: 0 })).toBe(true);
    expect(showsEmptyCalendar({ view: "month", preview: false, ready: true, taskCount: 1 })).toBe(false);
  });

  it("doesn't flash while loading, and only on Month", () => {
    expect(showsEmptyCalendar({ view: "month", preview: false, ready: false, taskCount: 0 })).toBe(false);
    expect(showsEmptyCalendar({ view: "week", preview: false, ready: true, taskCount: 0 })).toBe(false);
  });

  it("shows with ?empty=1 as a preview", () => {
    expect(showsEmptyCalendar({ view: "month", preview: true, ready: false, taskCount: 5 })).toBe(true);
  });
});
