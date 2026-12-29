import { describe, expect, it } from "vitest";
import { durationLabel, rangeLabel, clockLabel, parseIsoDay } from "./format";
import { MOCK_NOW, TASKS } from "./mock";
import { focusSeconds, happeningNow, minutesLeft, nextFreeSlot, progress, searchTasks, upNext } from "./schedule";

const d = (h: number, m = 0) => new Date(2026, 11, 14, h, m);
const task = (sh: number, sm: number, eh: number, em: number, done = false) => ({
  start: d(sh, sm),
  end: d(eh, em),
  done,
});

describe("happening now and up next", () => {
  it("matches the Home design with the sample data", () => {
    const now = happeningNow(TASKS, MOCK_NOW);
    expect(now?.title).toBe("Literature review");
    expect(minutesLeft(now!, MOCK_NOW)).toBe(35);
    expect(Math.round(progress(now!, MOCK_NOW) * 100)).toBe(42);
    expect(upNext(TASKS, MOCK_NOW).map((t) => t.title)).toEqual(["UPS class", "Gym", "CFA reading", "Call home"]);
  });

  it("start is inclusive and end is exclusive", () => {
    const t = task(12, 0, 13, 0);
    expect(happeningNow([t], d(12))).toBe(t);
    expect(happeningNow([t], d(13))).toBeNull();
  });

  it("skips done tasks", () => {
    expect(happeningNow([task(12, 0, 13, 0, true)], d(12, 30))).toBeNull();
    expect(upNext([task(14, 0, 15, 0, true)], d(12))).toEqual([]);
  });
});

describe("focus timer length", () => {
  it("is the task's length before it starts", () => {
    expect(focusSeconds(task(14, 0, 15, 0), d(12))).toBe(3600);
  });
  it("is the time left once it has started", () => {
    expect(focusSeconds(task(12, 30, 13, 30), d(12, 55))).toBe(35 * 60);
  });
});

describe("next free slot", () => {
  const busy = [task(13, 0, 14, 0), task(14, 0, 15, 30)];
  it("starts at the next half hour after any clash", () => {
    const s = nextFreeSlot(busy, d(12, 40), 60);
    expect(s.start).toEqual(d(15, 30));
  });
  it("leaves 10 minutes after long tasks when buffer is on", () => {
    const s = nextFreeSlot(busy, d(12, 40), 60, true);
    expect(s.start).toEqual(d(15, 40));
  });
});

describe("format", () => {
  it("writes ranges and lengths like the designs", () => {
    expect(rangeLabel(d(12, 30), d(13, 30))).toBe("12:30 – 1:30 PM");
    expect(rangeLabel(d(11, 30), d(12, 30))).toBe("11:30 AM – 12:30 PM");
    expect(durationLabel(90)).toBe("1 hr 30 min");
    expect(durationLabel(90, "desktop")).toBe("1 hr 30");
    expect(durationLabel(30)).toBe("30 min");
    expect(clockLabel(1104)).toBe("18:24");
  });
  it("parses only real dates", () => {
    expect(parseIsoDay("2026-12-14")).toEqual(new Date(2026, 11, 14));
    expect(parseIsoDay("2026-02-31")).toBeNull();
    expect(parseIsoDay("nope")).toBeNull();
  });
});

describe("Add task fields", () => {
  const day = new Date(2026, 11, 14);
  it("reads time ranges", async () => {
    const { parseTimeRange } = await import("./format");
    expect(parseTimeRange("3:00 – 4:00 PM", day)).toEqual({ start: d(15), end: d(16) });
    expect(parseTimeRange("11:30 – 12:30 PM", day)).toEqual({ start: d(11, 30), end: d(12, 30) });
    expect(parseTimeRange("9 AM - 10:30 AM", day)).toEqual({ start: d(9), end: d(10, 30) });
    expect(parseTimeRange("4 – 3 PM", day)).toBeNull();
    expect(parseTimeRange("soon", day)).toBeNull();
  });
  it("tells an end before the start apart from text it can't read", async () => {
    const { endsBeforeStart } = await import("./format");
    expect(endsBeforeStart("4 – 3 PM")).toBe(true);
    expect(endsBeforeStart("11:00 PM – 1:00 AM")).toBe(true);
    expect(endsBeforeStart("3 – 4 PM")).toBe(false);
    expect(endsBeforeStart("later")).toBe(false);
  });
  it("reads the Date field with or without a year", async () => {
    const { dateFieldLabel, parseDateField } = await import("./format");
    const ref = new Date(2026, 11, 14);
    expect(parseDateField("Tue, 15 Dec", ref)).toEqual(new Date(2026, 11, 15));
    expect(parseDateField("4 Jan", ref)).toEqual(new Date(2027, 0, 4));
    expect(parseDateField("Sat, 31 Jan 2026", ref)).toEqual(new Date(2026, 0, 31));
    expect(parseDateField("31 Feb", ref)).toBeNull();
    expect(dateFieldLabel(new Date(2026, 11, 15), ref)).toBe("Tue, 15 Dec");
    expect(dateFieldLabel(new Date(2027, 0, 4), ref)).toBe("Mon, 4 Jan");
    expect(dateFieldLabel(new Date(2026, 0, 31), ref)).toBe("Sat, 31 Jan 2026");
    expect(dateFieldLabel(new Date(2029, 1, 28), ref)).toBe("Wed, 28 Feb 2029");
    // A repeat's end date: any day before the task's date means next year.
    expect(parseDateField("1 Dec", ref, true)).toEqual(new Date(2027, 11, 1));
    expect(parseDateField("14 Dec", ref, true)).toEqual(new Date(2026, 11, 14));
    expect(parseDateField("1 Dec 2026", ref, true)).toEqual(new Date(2026, 11, 1));
    expect(dateFieldLabel(new Date(2027, 11, 1), ref, true)).toBe("Wed, 1 Dec");
    expect(dateFieldLabel(new Date(2026, 11, 1), ref, true)).toBe("Tue, 1 Dec 2026");
  });
  it("converts the time wheel's minutes to and from the field's text", async () => {
    const { minuteLabel, minuteRange, minuteRangeLabel } = await import("./format");
    expect(minuteRange("3:00 – 4:00 PM")).toEqual({ start: 900, end: 960 });
    expect(minuteRange("11:30 – 12:30 PM")).toEqual({ start: 690, end: 750 });
    expect(minuteRange("later")).toBeNull();
    expect(minuteRangeLabel({ start: 900, end: 960 })).toBe("3:00 – 4:00 PM");
    expect(minuteRangeLabel({ start: 0, end: 30 })).toBe("12:00 – 12:30 AM");
    expect(minuteRangeLabel({ start: 690, end: 750 })).toBe("11:30 AM – 12:30 PM");
    expect(minuteLabel(1439)).toBe("11:59 PM");
  });
  it("reads dates", async () => {
    const { parseShortDate } = await import("./format");
    expect(parseShortDate("Mon, 14 Dec", day)).toEqual(day);
    expect(parseShortDate("2 January", day)).toEqual(new Date(2026, 0, 2));
    expect(parseShortDate("31 Feb", day)).toBeNull();
  });
});

describe("task search", () => {
  it("finds titles and notes once each, at the next time", () => {
    const hits = searchTasks(TASKS, "review", MOCK_NOW);
    expect(hits.map((t) => t.title)).toEqual(["Literature review"]);
    expect(hits[0].start.getDate()).toBe(14); // today's is still running
    expect(searchTasks(TASKS, "reliance", MOCK_NOW).map((t) => t.title)).toEqual(["Literature review"]);
    expect(searchTasks(TASKS, "advisor", MOCK_NOW)[0].start.getDate()).toBe(15); // today's is over
  });

  it("finds nothing for an empty query", () => {
    expect(searchTasks(TASKS, "  ", MOCK_NOW)).toEqual([]);
  });
});
