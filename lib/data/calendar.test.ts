import { describe, expect, it } from "vitest";
import { monthDots, step, viewTitle, weekDates } from "./calendar";
import { CATEGORIES, TASKS } from "./mock";
import { distinctColors } from "@/lib/utils/calendar-layout";

const day = new Date(2026, 11, 14);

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

  it("respects the week start", () => {
    expect(weekDates(day, "mon")[0]).toEqual(day);
    expect(weekDates(day, "sun")[0]).toEqual(new Date(2026, 11, 13));
  });

  it("moves by the view's unit", () => {
    expect(step("month", day, 1)).toEqual(new Date(2027, 0, 1));
    expect(step("week", day, -1)).toEqual(new Date(2026, 11, 7));
    expect(step("day", day, 1)).toEqual(new Date(2026, 11, 15));
    expect(step("year", day, -1)).toEqual(new Date(2025, 11, 14));
  });

  it("gives each day at most three distinct dots", () => {
    const views = TASKS.map((t) => ({ ...t, category: CATEGORIES.find((c) => c.id === t.categoryId)! }));
    const dots = monthDots(views, 2026, 11);
    expect(distinctColors(dots[14])).toEqual(["#FF5C7A", "#A66CFF", "#4F7CFF"]);
  });
});
