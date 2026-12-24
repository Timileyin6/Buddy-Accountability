/**
 * Home rules (DESIGN_SPEC → Behaviours): Happening now = start ≤ now < end; Up next = the rest
 * of today's tasks after now, in time order; plus the empty Home rule (DECISIONS → Tasks and Home).
 */
import { describe, expect, it } from "vitest";
import { happeningNow, homeIsEmpty, minutesLeft, progress, upNext } from "./schedule";

type T = { id: string; taskId: string; start: Date; end: Date; done: boolean };

/** A task on 14 Dec 2026 (or `day`) from `from` to `to` hours, e.g. 12.5 = 12:30. */
function task(id: string, from: number, to: number, opts: { day?: number; done?: boolean; taskId?: string } = {}): T {
  const at = (h: number, day: number) => new Date(2026, 11, day, Math.floor(h), Math.round((h % 1) * 60));
  const day = opts.day ?? 14;
  return { id, taskId: opts.taskId ?? id, start: at(from, day), end: to > from ? at(to, day) : at(to, day + 1), done: !!opts.done };
}

const at = (h: number, m = 0, day = 14) => new Date(2026, 11, day, h, m);
const ids = (ts: T[]) => ts.map((t) => t.id);

describe("Happening now", () => {
  it("is the task running now", () => {
    const tasks = [task("a", 9, 10), task("b", 12.5, 13.5), task("c", 14, 15)];
    expect(happeningNow(tasks, at(12, 55))?.id).toBe("b");
  });

  it("starts exactly at its start time", () => {
    expect(happeningNow([task("a", 13, 14)], at(13))?.id).toBe("a");
  });

  it("is over exactly at its end time", () => {
    expect(happeningNow([task("a", 12, 13)], at(13))).toBeNull();
  });

  it("is nothing between tasks", () => {
    expect(happeningNow([task("a", 9, 10), task("b", 14, 15)], at(12))).toBeNull();
  });

  it("leaves out a task already marked done", () => {
    expect(happeningNow([task("a", 12, 14, { done: true })], at(13))).toBeNull();
  });

  it("picks the earlier start when two tasks overlap, whatever the list order", () => {
    const tasks = [task("late", 12.5, 14), task("early", 12, 13)];
    expect(happeningNow(tasks, at(12, 45))?.id).toBe("early");
  });

  it("includes a task that started yesterday and runs past midnight", () => {
    const night = task("night", 23, 1, { day: 13 });
    expect(happeningNow([night], at(0, 30))?.id).toBe("night");
  });

  it("shows progress as elapsed / duration, and the minutes left", () => {
    const t = task("a", 12.5, 13.5);
    expect(progress(t, at(12, 55))).toBeCloseTo(25 / 60);
    expect(minutesLeft(t, at(12, 55))).toBe(35);
    expect(progress(t, at(15))).toBe(1);
    expect(minutesLeft(t, at(15))).toBe(0);
  });
});

describe("Up next", () => {
  it("is the rest of today's tasks after now, in time order", () => {
    const tasks = [task("gym", 17, 18), task("class", 14, 15), task("past", 9, 10), task("now", 12.5, 13.5)];
    expect(ids(upNext(tasks, at(12, 55)))).toEqual(["class", "gym"]);
  });

  it("leaves out tomorrow's tasks and done ones", () => {
    const tasks = [task("later", 20, 21), task("done", 18, 19, { done: true }), task("tomorrow", 9, 10, { day: 15 })];
    expect(ids(upNext(tasks, at(12)))).toEqual(["later"]);
  });

  it("leaves out a task starting exactly now (it is Happening now)", () => {
    expect(ids(upNext([task("a", 13, 14)], at(13)))).toEqual([]);
  });

  it("shows only today's day of a repeating task", () => {
    const tasks = [
      task("lit_14", 15, 16, { taskId: "lit" }),
      task("lit_15", 15, 16, { taskId: "lit", day: 15 }),
      task("lit_16", 15, 16, { taskId: "lit", day: 16 }),
    ];
    expect(ids(upNext(tasks, at(12)))).toEqual(["lit_14"]);
  });

  it("is empty late in the evening when everything is over", () => {
    expect(upNext([task("a", 9, 10), task("b", 14, 15)], at(22))).toEqual([]);
  });
});

describe("empty Home", () => {
  it("shows when there are no tasks at all", () => {
    expect(homeIsEmpty([], at(12), [])).toBe(true);
  });

  it("shows when the only tasks are on other days", () => {
    expect(homeIsEmpty([task("a", 9, 10, { day: 13 }), task("b", 9, 10, { day: 15 })], at(12), [])).toBe(true);
  });

  it("does not show when there is a task today, even one already done or over", () => {
    expect(homeIsEmpty([task("a", 8, 9, { done: true })], at(12), [])).toBe(false);
  });

  it("stays while the only tasks today were added from Quick start", () => {
    const tasks = [task("q1", 13, 14), task("q2", 14, 15)];
    expect(homeIsEmpty(tasks, at(12), ["q1", "q2"])).toBe(true);
    expect(homeIsEmpty([...tasks, task("mine", 16, 17)], at(12), ["q1", "q2"])).toBe(false);
  });
});
