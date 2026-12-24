import { describe, expect, it } from "vitest";
import { blockPosition, distinctColors, gridHours, hourLabels, layoutLanes, monthCells, nowLineTop, weekdayLabels } from "./calendar-layout";

describe("blockPosition", () => {
  it("places a 12:30–1:30 block on the phone week grid like the design (40px/hour, 1px inset)", () => {
    expect(blockPosition(12.5, 13.5, { firstHour: 8, hourHeight: 40, inset: 1 })).toEqual({ top: 181, height: 38 });
  });

  it("matches the desktop day view: 8:30–9:00 is top 30, height 24 (56px/hour, 2px inset)", () => {
    expect(blockPosition(8.5, 9, { firstHour: 8, hourHeight: 56, inset: 2 })).toEqual({ top: 30, height: 24 });
  });

  it("never returns a negative height", () => {
    expect(blockPosition(9, 9, { firstHour: 8, hourHeight: 48, inset: 2 }).height).toBe(0);
  });
});

describe("nowLineTop", () => {
  const opts = { firstHour: 8, lastHour: 20, hourHeight: 48 };
  it("is (now − first hour) × hour height", () => {
    expect(nowLineTop(13.1, opts)).toBeCloseTo(244.8);
  });
  it("is hidden before or after the visible hours", () => {
    expect(nowLineTop(7.5, opts)).toBeNull();
    expect(nowLineTop(21.5, opts)).toBeNull();
  });
});

describe("monthCells", () => {
  it("December 2026 starts on a Tuesday: one blank with a Monday start", () => {
    const cells = monthCells(2026, 11, "mon");
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBe(1);
    expect(cells.filter((c) => c !== null)).toHaveLength(31);
  });

  it("two blanks with a Sunday start", () => {
    const cells = monthCells(2026, 11, "sun");
    expect(cells.slice(0, 3)).toEqual([null, null, 1]);
  });

  it("no blanks when the 1st falls on the week start (June 2026 starts on a Monday)", () => {
    expect(monthCells(2026, 5, "mon")[0]).toBe(1);
  });

  it("handles February in a leap year", () => {
    expect(monthCells(2028, 1, "mon").filter((c) => c !== null)).toHaveLength(29);
  });
});

describe("weekdayLabels", () => {
  it("starts on the user's week start", () => {
    expect(weekdayLabels("mon", "short")[0]).toBe("Mon");
    expect(weekdayLabels("sun", "short")).toEqual(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
    expect(weekdayLabels("mon", "letter")).toEqual(["M", "T", "W", "T", "F", "S", "S"]);
  });
});

describe("distinctColors (month dots)", () => {
  it("keeps up to 3 different colours, in order", () => {
    expect(distinctColors(["#A", "#B", "#a", "#C", "#D"])).toEqual(["#A", "#B", "#C"]);
  });
  it("returns fewer when there are fewer", () => {
    expect(distinctColors(["#A", "#A"])).toEqual(["#A"]);
    expect(distinctColors([])).toEqual([]);
  });
});

describe("hourLabels", () => {
  it("writes phone and desktop labels like the designs", () => {
    expect(hourLabels(8, 13, false)).toEqual(["8am", "9am", "10am", "11am", "12pm", "1pm"]);
    expect(hourLabels(20, 21, true)).toEqual(["8 pm", "9 pm"]);
  });
});

describe("gridHours", () => {
  const base = { firstHour: 8, lastHour: 20 };
  it("keeps the base hours when everything fits", () => {
    expect(gridHours([{ start: 9, end: 21 }], base)).toEqual(base);
  });
  it("starts earlier and ends later to fit blocks", () => {
    expect(gridHours([{ start: 5.75, end: 6.5 }, { start: 21, end: 22.25 }], base)).toEqual({ firstHour: 5, lastHour: 22 });
  });
  it("stays within the day", () => {
    expect(gridHours([{ start: 0, end: 24 }], base)).toEqual({ firstHour: 0, lastHour: 23 });
  });
  it("draws the current-time line in a widened grid", () => {
    const { firstHour, lastHour } = gridHours([{ start: 6, end: 7 }], base);
    expect(nowLineTop(6.5, { firstHour, lastHour, hourHeight: 48 })).toBe(24);
  });
});

describe("layoutLanes", () => {
  it("gives a lone block the whole column", () => {
    expect(layoutLanes([{ start: 9, end: 10 }])).toEqual([{ start: 9, end: 10, lane: 0, lanes: 1 }]);
  });
  it("blocks that only touch don't share", () => {
    expect(layoutLanes([{ start: 9, end: 10 }, { start: 10, end: 11 }]).map((e) => e.lanes)).toEqual([1, 1]);
  });
  it("three overlapping blocks get three lanes; a free lane is reused", () => {
    const out = layoutLanes([
      { start: 9, end: 12 },
      { start: 9.5, end: 10 },
      { start: 9.75, end: 11 },
      { start: 10, end: 10.5 },
    ]);
    expect(out.map((e) => [e.start, e.lane, e.lanes])).toEqual([
      [9, 0, 3],
      [9.5, 1, 3],
      [9.75, 2, 3],
      [10, 1, 3],
    ]);
  });
});
