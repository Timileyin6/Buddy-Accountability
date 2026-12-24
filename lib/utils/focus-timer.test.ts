import { describe, expect, it } from "vitest";
import { addFive, end, focusedMinutes, initTimer, pause, play, remaining, takeBreak, tick } from "./focus-timer";

const T0 = 1_000_000;
const sec = (n: number) => T0 + n * 1000;

describe("focus timer", () => {
  it("starts paused at the given length", () => {
    const s = initTimer(2100);
    expect(s.running).toBe(false);
    expect(remaining(s, T0)).toBe(2100);
  });

  it("counts from timestamps, so a sleeping tab doesn't fall behind", () => {
    const s = play(initTimer(600), T0);
    expect(remaining(s, sec(250))).toBe(350);
  });

  it("pauses and resumes where it was", () => {
    let s = play(initTimer(600), T0);
    s = pause(s, sec(100));
    expect(remaining(s, sec(500))).toBe(500);
    s = play(s, sec(500));
    expect(remaining(s, sec(510))).toBe(490);
  });

  it("+5 adds five minutes, running or paused", () => {
    expect(remaining(addFive(initTimer(600)), T0)).toBe(900);
    const s = addFive(play(initTimer(600), T0));
    expect(remaining(s, sec(60))).toBe(840);
    expect(s.total).toBe(900);
  });

  it("finishes by itself when the time is up", () => {
    const s = tick(play(initTimer(60), T0), sec(61));
    expect(s.phase).toBe("done");
    expect(focusedMinutes(s)).toBe(1);
  });

  it("End stops early and a break then continues with the time left", () => {
    let s = play(initTimer(1500), T0);
    s = end(s, sec(600));
    expect(s.phase).toBe("done");
    expect(focusedMinutes(s)).toBe(10);
    s = takeBreak(s, sec(600));
    expect(s.phase).toBe("break");
    expect(remaining(s, sec(700))).toBe(200);
    s = tick(s, sec(900));
    expect(s.phase).toBe("focus");
    expect(s.running).toBe(true);
    expect(remaining(s, sec(900))).toBe(900);
  });

  it("a phase that ran out while asleep ends at the moment it ran out", () => {
    let s = takeBreak(end(play(initTimer(1200), T0), sec(600)), sec(600)); // break until 900, 600 focus left
    s = tick(s, sec(1000));
    expect(s.phase).toBe("focus");
    expect(s.endsAt).toBe(sec(1500));
  });

  it("after a break with no time left, starts again at the full length", () => {
    let s = tick(play(initTimer(120), T0), sec(120));
    s = end(takeBreak(s, sec(120)), sec(130));
    expect(remaining(s, sec(130))).toBe(120);
  });
});
