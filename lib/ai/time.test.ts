import { describe, expect, it } from "vitest";
import { planWhen } from "../data/chat";
import { freeTime, freeTimeReply } from "./free-time";
import { habitSummary } from "./habits";
import { fromLocal, isDate, startOfDate, toLocal } from "./zoned";

const utc = (s: string) => new Date(`${s}:00Z`);

describe("local times", () => {
  it("goes both ways, across clock changes", () => {
    for (const [tz, local, moment] of [
      ["America/New_York", "2027-01-05T09:00", "2027-01-05T14:00"],
      ["America/New_York", "2027-07-05T09:00", "2027-07-05T13:00"],
      ["Europe/London", "2027-03-28T02:30", "2027-03-28T01:30"],
      ["Asia/Kolkata", "2027-01-05T00:10", "2027-01-04T18:40"],
    ]) {
      expect(fromLocal(local, tz)).toEqual(utc(moment));
      expect(toLocal(utc(moment), tz)).toBe(local);
    }
  });
  it("knows which dates are real", () => {
    expect([isDate("2027-02-28"), isDate("2027-02-29"), isDate("soon")]).toEqual([true, false, false]);
    expect(fromLocal("2027-01-05", "UTC")).toBeNull();
  });
  it("starts a day at 1 AM where midnight is skipped", () => {
    expect(toLocal(startOfDate("2026-04-24", "Africa/Cairo"), "Africa/Cairo")).toBe("2026-04-24T01:00");
  });
});

describe("free time", () => {
  const hours = { tz: "UTC", workStart: "09:00", workEnd: "17:00", buffer: true };
  const busy = [
    { start: utc("2027-01-05T10:00"), end: utc("2027-01-05T12:00") },
    { start: utc("2027-01-05T11:00"), end: utc("2027-01-05T11:30") },
    { start: utc("2027-01-05T16:45"), end: utc("2027-01-05T18:00") },
  ];
  const free = (now: string) => freeTime(busy, "2027-01-05", "2027-01-05", 30, hours, utc(now)).map((s) => [toLocal(s.start, "UTC").slice(11), toLocal(s.end, "UTC").slice(11)]);

  it("skips tasks, short gaps, and 10 minutes after a long task", () => {
    expect(free("2027-01-04T00:00")).toEqual([["09:00", "10:00"], ["12:10", "16:45"]]);
  });
  it("starts from now, on a quarter hour", () => expect(free("2027-01-05T13:02")).toEqual([["13:15", "16:45"]]));
  it("is empty when the day is over", () => expect(free("2027-01-05T18:00")).toEqual([]));
  it("is told in plain words", () => {
    const spans = freeTime(busy, "2027-01-05", "2027-01-05", 30, hours, utc("2027-01-04T00:00"));
    expect(freeTimeReply(spans, hours)).toBe("You have 5.5 free hours in the next 7 days. Your longest free times:\nTue 9:00 AM – 10:00 AM\nTue 12:10 PM – 4:45 PM");
    expect(freeTimeReply([], hours)).toContain("no free time");
  });
});

describe("habits", () => {
  it("needs three finished tasks, and gives the usual start", () => {
    const done = ["17:00", "17:30", "09:00"].map((t, i) => ({ category: "Health", start: utc(`2027-01-0${i + 1}T${t}`) }));
    expect(habitSummary(done, "UTC")).toBe("Health: usually starts around 17:00");
    expect(habitSummary(done.slice(1), "UTC")).toBe("");
  });
});

describe("times in a plan", () => {
  const now = new Date(2027, 0, 4, 12);
  const when = (day: number, h: number) => planWhen(new Date(2027, 0, day, h), new Date(2027, 0, day, h + 1, 30), now);
  it("reads like the design, with a date or AM/PM only when needed", () => {
    expect(when(6, 9)).toBe("Wed 9:00 – 10:30");
    expect(when(13, 9)).toBe("Wed 13 Jan 9:00 – 10:30");
    expect(when(6, 21)).toBe("Wed 9:00 – 10:30 PM");
  });
});
