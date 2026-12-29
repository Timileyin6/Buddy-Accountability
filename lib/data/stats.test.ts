import { afterEach, describe, expect, it } from "vitest";
import { buildStats, statsPeriod } from "./stats";

const research = { id: "r", name: "Research", color: "#4F7CFF" };
const health = { id: "h", name: "Health", color: "#22B07D" };
/** December 2026: the 14th is a Monday. */
const at = (day: number, h = 0, month = 11, year = 2026) => new Date(year, month, day, Math.floor(h), (h % 1) * 60);
const task = (day: number, from: number, to: number, done = true, category = research, month = 11, year = 2026) => ({
  start: at(day, from, month, year),
  end: at(day, to, month, year),
  done,
  category,
});
const WED = at(16, 12);

describe("totals", () => {
  it("counts finished tasks, their hours and the share of due plans", () => {
    const s = buildStats([task(14, 9, 10.5), task(15, 9, 10, false), task(16, 9, 10), task(18, 9, 10, false)], "week", WED, "mon");
    expect(s.tasksDone).toBe(2);
    expect(s.hours).toBe(2.5);
    expect(s.completion).toBe(67); // Friday isn't due yet
  });
  it("counts a task finished early, but not one still running", () => {
    expect(buildStats([task(18, 9, 10)], "week", WED, "mon").completion).toBe(100);
    expect(buildStats([task(16, 11, 13, false)], "week", WED, "mon").completion).toBeNull();
  });
  it("is all zeros, with no comparison, for a new account", () => {
    const s = buildStats([], "week", WED, "mon");
    expect(s).toMatchObject({ tasksDone: 0, hours: 0, completion: null, tasksDoneTrend: null, hoursTrend: null, completionTrend: null, byCategory: [] });
    expect(s.chart).toHaveLength(7);
  });
});

describe("change from the period before", () => {
  it("compares with the same point last week", () => {
    // Last week: 1 done by Wednesday noon, and 2 later that don't count yet.
    const last = [task(7, 9, 10), task(8, 9, 10, false), task(10, 9, 12), task(11, 9, 12)];
    const s = buildStats([...last, task(14, 9, 11), task(15, 9, 10)], "week", WED, "mon");
    expect(s.tasksDoneTrend).toEqual({ text: "+1 on last week", tone: "up" });
    expect(s.hoursTrend).toEqual({ text: "+2h on last week", tone: "up" });
    expect(s.completionTrend).toEqual({ text: "+50% on last week", tone: "up" });
  });
  it("says when it went down (with a real minus sign) or stayed the same", () => {
    const s = buildStats([task(7, 9, 10), task(8, 9, 10), task(14, 9, 10)], "week", WED, "mon");
    expect(s.tasksDoneTrend).toEqual({ text: "−1 on last week", tone: "down" });
    expect(s.completionTrend).toEqual({ text: "Same as last week", tone: "neutral" });
  });
  it("names the month and the year", () => {
    const tasks = [task(5, 9, 10, true, research, 10), task(5, 9, 10, true, research, 5, 2025), task(14, 9, 10), task(15, 9, 10)];
    expect(buildStats(tasks, "month", WED, "mon").tasksDoneTrend?.text).toBe("+1 on last month");
    expect(buildStats(tasks, "year", WED, "mon").tasksDoneTrend?.text).toBe("+2 on last year");
  });
  it("uses the last day of a shorter month before", () => {
    expect(statsPeriod("month", at(31, 12, 2), "mon").previousNow).toEqual(at(28, 12, 1));
  });
});

describe("week start", () => {
  it("puts Sunday in the week the setting says", () => {
    const sunday = [task(13, 9, 10)];
    expect(buildStats(sunday, "week", WED, "mon").tasksDone).toBe(0);
    const s = buildStats(sunday, "week", WED, "sun");
    expect(s.tasksDone).toBe(1);
    expect(s.chart.map((c) => c.label).join()).toBe("Sun,Mon,Tue,Wed,Thu,Fri,Sat");
  });
});

describe("time by category", () => {
  it("is biggest first, with shares of the total and of the biggest", () => {
    const s = buildStats([task(14, 9, 10, true, health), task(14, 10, 13), task(15, 9, 12, false, health)], "week", WED, "mon");
    expect(s.byCategory).toEqual([
      { category: research, hours: 3, percent: 75, ofLargest: 1 },
      { category: health, hours: 1, percent: 25, ofLargest: 1 / 3 },
    ]);
  });
});

describe("chart", () => {
  it("shows planned and done per day, and marks today", () => {
    const { chart } = buildStats([task(14, 9, 11), task(14, 12, 13, false), task(18, 9, 10, false)], "week", WED, "mon");
    expect(chart[0]).toEqual({ label: "Mon", name: "Monday", planned: 3, done: 2, current: false });
    expect(chart[4]).toMatchObject({ planned: 1, done: 0 });
    expect(chart.findIndex((c) => c.current)).toBe(2);
  });
  it("cuts a month into its weeks", () => {
    const s = buildStats([task(1, 9, 10), task(31, 9, 10)], "month", WED, "mon");
    expect(s.chart.map((c) => c.label)).toEqual(["1–6", "7–13", "14–20", "21–27", "28–31"]);
    expect(s.chart.map((c) => c.done)).toEqual([1, 0, 0, 0, 1]);
    expect(buildStats([], "month", at(16, 12, 7), "mon").chart.map((c) => c.label)[0]).toBe("1–2");
  });
  it("has 12 months in a year", () => {
    const { chart } = buildStats([task(3, 9, 10, true, research, 0)], "year", WED, "mon");
    expect(chart).toHaveLength(12);
    expect(chart[0]).toMatchObject({ label: "Jan", done: 1 });
    expect(chart[11].current).toBe(true);
  });
});

describe("clock changes", () => {
  const before = process.env.TZ;
  afterEach(() => {
    process.env.TZ = before;
  });
  it("keeps every task on its own day when the clocks go back", () => {
    process.env.TZ = "America/New_York"; // back on Sunday 1 November 2026
    const list = [task(26, 9, 10, true, research, 9), task(1, 23, 23.5, true, research, 10), task(2, 0, 1, true, research, 10)];
    const s = buildStats(list, "week", new Date(2026, 10, 1, 23, 45), "mon");
    expect(s.chart.map((c) => c.done)).toEqual([1, 0, 0, 0, 0, 0, 0.5]);
    expect(s.tasksDone).toBe(2);
  });
});
