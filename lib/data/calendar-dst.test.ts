/**
 * The calendar on the days the clocks change. Run as if the device were in New York:
 * clocks went forward on 8 March 2026 and go back on 1 November 2026.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { step, toEvent, visibleRange, weekDates } from "./calendar";
import { CATEGORIES, TASKS } from "./mock";

let saved: string | undefined;
beforeAll(() => {
  saved = process.env.TZ;
  process.env.TZ = "America/New_York";
});
afterAll(() => {
  if (saved === undefined) delete process.env.TZ;
  else process.env.TZ = saved;
});

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m, d, h);

describe("clock changes (America/New_York)", () => {
  it("runs as if in New York", () => {
    // 8 March 2026 is 23 hours long there.
    expect((at(2026, 2, 9).getTime() - at(2026, 2, 8).getTime()) / 3600000).toBe(23);
  });

  it("keeps a 9 AM block at 9 AM on the day the clocks go forward", () => {
    const t = { ...TASKS[0], start: at(2026, 2, 8, 9), end: at(2026, 2, 8, 10), category: CATEGORIES[0] };
    expect(toEvent(t)).toMatchObject({ start: 9, end: 10 });
  });

  it("moves a day at a time to midnight, even across a 23 or 25 hour day", () => {
    expect(step("day", at(2026, 2, 7), 1)).toEqual(at(2026, 2, 8));
    expect(step("day", at(2026, 2, 8), 1)).toEqual(at(2026, 2, 9));
    expect(step("day", at(2026, 10, 1), 1)).toEqual(at(2026, 10, 2));
  });

  it("gives seven midnights for a week with a clock change", () => {
    const days = weekDates(at(2026, 2, 8), "mon");
    expect(days.map((d) => [d.getDate(), d.getHours()])).toEqual([
      [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0],
    ]);
    expect(visibleRange("day", at(2026, 2, 8, 15), "mon")).toEqual({ from: at(2026, 2, 8), to: at(2026, 2, 9) });
  });
});
