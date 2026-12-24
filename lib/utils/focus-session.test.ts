import { describe, expect, it } from "vitest";
import { advance, FORGET_DONE_AFTER_MS, parseRun, start, step, type FocusRun, type SessionRow } from "./focus-session";
import { remaining } from "./focus-timer";

const T0 = Date.UTC(2026, 11, 14, 11, 55);
const sec = (n: number) => T0 + n * 1000;
const iso = (ms: number) => new Date(ms).toISOString();

/** Ids s1, s2, … in order. */
function ids() {
  let n = 0;
  return () => `s${++n}`;
}

describe("focus sessions", () => {
  it("starting saves a running focus row", () => {
    const { run, rows } = start(2100, T0, ids());
    expect(run.timer.running).toBe(true);
    expect(rows).toEqual<SessionRow[]>([
      { id: "s1", kind: "focus", startedAt: iso(T0), pausedAt: null, endedAt: null, plannedSeconds: 2100, focusedSeconds: 0 },
    ]);
  });

  it("pause, +5 and play update the same row", () => {
    const id = ids();
    let s = start(1500, T0, id);
    s = step(s.run, "pause", sec(600), id);
    expect(s.rows).toEqual([expect.objectContaining({ id: "s1", pausedAt: iso(sec(600)), focusedSeconds: 600, endedAt: null })]);

    s = step(s.run, "addFive", sec(900), id);
    expect(s.rows[0]).toMatchObject({ id: "s1", plannedSeconds: 1800, focusedSeconds: 600 });

    s = step(s.run, "play", sec(1000), id);
    expect(s.rows[0]).toMatchObject({ id: "s1", pausedAt: null, focusedSeconds: 600 });
    // Paused time doesn't count: 600 focused + 60 more.
    expect(remaining(s.run.timer, sec(1060))).toBe(1800 - 660);
  });

  it("a button that changes nothing saves nothing", () => {
    const { run } = start(600, T0, ids());
    const s = step(run, "play", sec(5), ids());
    expect(s.run).toBe(run);
    expect(s.rows).toEqual([]);
    expect(step(run, "tick", sec(5), ids()).run).toBe(run);
  });

  it("End closes the row with the time focused and shows the completion screen", () => {
    const id = ids();
    const s = step(start(1500, T0, id).run, "end", sec(600), id);
    expect(s.run.timer.phase).toBe("done");
    expect(s.run.session).toBeNull();
    expect(s.rows).toEqual([expect.objectContaining({ id: "s1", endedAt: iso(sec(600)), focusedSeconds: 600, plannedSeconds: 1500 })]);
  });

  it("a break is its own row, then focus continues in a new row with the time left", () => {
    const id = ids();
    let s = step(start(1500, T0, id).run, "end", sec(600), id);
    s = step(s.run, "takeBreak", sec(610), id);
    expect(s.rows).toEqual([expect.objectContaining({ id: "s2", kind: "break", plannedSeconds: 300, endedAt: null })]);

    s = step(s.run, "tick", sec(910), id);
    expect(s.rows).toEqual([
      expect.objectContaining({ id: "s2", kind: "break", endedAt: iso(sec(910)), focusedSeconds: 300 }),
      expect.objectContaining({ id: "s3", kind: "focus", startedAt: iso(sec(910)), plannedSeconds: 900, endedAt: null }),
    ]);
  });

  it("Close saves the time so far and can't be continued", () => {
    const id = ids();
    const s = step(start(1500, T0, id).run, "close", sec(120), id);
    expect(s.run.closed).toBe(true);
    expect(s.rows).toEqual([expect.objectContaining({ id: "s1", endedAt: iso(sec(120)), focusedSeconds: 120 })]);
    expect(step(s.run, "play", sec(130), id)).toEqual({ run: s.run, rows: [] });
  });

  it("Close on the completion screen saves nothing more", () => {
    const id = ids();
    const done = step(start(600, T0, id).run, "end", sec(60), id).run;
    expect(step(done, "close", sec(70), id).rows).toEqual([]);
  });
});

describe("after the phone was locked or the tab slept", () => {
  it("the time keeps going and the row ends when the time ran out, not when the phone woke", () => {
    const id = ids();
    const { run } = start(1500, T0, id);
    expect(remaining(run.timer, sec(1000))).toBe(500);

    const s = advance(run, sec(5000), id);
    expect(s.run.timer.phase).toBe("done");
    expect(s.rows).toEqual([expect.objectContaining({ id: "s1", endedAt: iso(sec(1500)), focusedSeconds: 1500 })]);
  });

  it("a break that ran out while away continues focus from that moment, and that can run out too", () => {
    const id = ids();
    let s = step(start(1200, T0, id).run, "end", sec(600), id); // 600 left
    s = step(s.run, "takeBreak", sec(600), id); // break until 900

    const half = advance(s.run, sec(1000), () => "other");
    expect(half.run.timer.phase).toBe("focus");
    expect(remaining(half.run.timer, sec(1000))).toBe(500); // started at 900

    const all = advance(s.run, sec(4000), id);
    expect(all.run.timer.phase).toBe("done");
    expect(all.rows.map((r) => [r.id, r.kind, r.endedAt])).toEqual([
      ["s2", "break", iso(sec(900))],
      ["s3", "focus", null],
      ["s3", "focus", iso(sec(1500))],
    ]);
    expect(all.run.timer.focused).toBe(1200);
  });

  it("a paused timer stays paused", () => {
    const id = ids();
    const paused = step(start(600, T0, id).run, "pause", sec(100), id).run;
    const s = advance(paused, sec(99_999), id);
    expect(s.run).toBe(paused);
    expect(remaining(s.run.timer, sec(99_999))).toBe(500);
  });

  it("a tap after waking up first catches up", () => {
    const id = ids();
    const s = step(start(600, T0, id).run, "pause", sec(5000), id);
    expect(s.run.timer.phase).toBe("done");
    expect(s.rows).toEqual([expect.objectContaining({ id: "s1", endedAt: iso(sec(600)) })]);
  });
});

describe("parseRun (the copy kept in the browser)", () => {
  const run = start(600, T0, ids()).run;

  it("reads back what was saved", () => {
    expect(parseRun(JSON.stringify(run), sec(10))).toEqual(run);
  });

  it("ignores anything else", () => {
    expect(parseRun(null, T0)).toBeNull();
    expect(parseRun("not json", T0)).toBeNull();
    expect(parseRun(JSON.stringify({ v: 2 }), T0)).toBeNull();
    expect(parseRun(JSON.stringify({ ...run, closed: true }), T0)).toBeNull();
  });

  it("forgets a completion screen after 12 hours, but never a running or paused timer", () => {
    const done: FocusRun = step(run, "end", sec(60), ids()).run;
    expect(parseRun(JSON.stringify(done), sec(60) + FORGET_DONE_AFTER_MS - 1)).not.toBeNull();
    expect(parseRun(JSON.stringify(done), sec(60) + FORGET_DONE_AFTER_MS + 1)).toBeNull();
    expect(parseRun(JSON.stringify(run), T0 + 3 * FORGET_DONE_AFTER_MS)).not.toBeNull();
  });
});
