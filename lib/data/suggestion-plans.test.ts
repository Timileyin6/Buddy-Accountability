import { describe, expect, it } from "vitest";
import { checkChanges } from "@/lib/ai/check";
import { fromLocal, toLocal } from "@/lib/ai/zoned";
import { planRequest, planSuggestion, type PlanRequest } from "./suggestion-plans";

const tz = "Africa/Lagos";
const time = (day: number, hhmm: string) => fromLocal(`2026-12-${day}T${hhmm}`, tz)!;
const now = time(14, "12:00");
const until = time(21, "00:00");
const hours = { tz, workStart: "08:00", workEnd: "20:00", buffer: false };
const GYM = "11111111-1111-4111-8111-111111111111";
const task = (title: string, day: number, from: string, to: string, o = {}) => ({
  taskId: `${title}-${day}`, occurrenceDate: `2026-12-${day}`, repeating: false, title, color: "#22B07D", isPrivate: false,
  done: false, start: time(day, from), end: time(day, to), categoryId: GYM, ...o,
});
type Task = ReturnType<typeof task>;
function plan(req: PlanRequest, tasks: Task[], h = hours): string[] {
  const changes = planSuggestion(req, { tasks, now, hours: h, until });
  // Whatever is planned must also pass the check used before Keep, here with every rule but hours.
  const { problems } = checkChanges(changes, { now, hours: h, existing: tasks, allowed: { overlap: false, anyTime: true } });
  expect(problems).toEqual([]);
  return changes.map((c) => `${c.title} ${toLocal(new Date(c.start_at), tz).slice(8)}-${toLocal(new Date(c.end_at), tz).slice(11)}`);
}
const mornings: PlanRequest = { type: "move", title: "gym", window: "morning" };
const focus: PlanRequest = { type: "move", categoryId: GYM, window: { from: 9, to: 11 } };
const longer: PlanRequest = { type: "longer", categoryId: GYM, minutes: 30 };
const other = { categoryId: null };

describe("moving to a part of the day", () => {
  it("uses the first free time on the same day, inside working hours", () => {
    expect(plan(mornings, [task("Gym", 15, "17:00", "18:00"), task("Class", 16, "08:00", "09:30", other), task("Gym", 16, "17:00", "18:00")])).toEqual([
      "Gym 15T08:00-09:00",
      "Gym 16T09:30-10:30",
    ]);
  });
  it("leaves alone what is done, past, too far ahead, already there or without room", () => {
    expect(plan(mornings, [
      task("Gym", 14, "10:00", "11:00"), task("Gym", 15, "17:00", "18:00", { done: true }), task("Gym", 16, "07:00", "08:00"),
      task("Trip", 17, "08:00", "12:00", other), task("Gym", 17, "17:00", "18:00"), task("Gym", 22, "17:00", "18:00"),
    ])).toEqual([]);
  });
  it("puts two tasks on one day one after the other", () => {
    expect(plan(focus, [task("Read", 15, "14:00", "15:00"), task("Write", 15, "16:00", "17:00")])).toEqual(["Read 15T09:00-10:00", "Write 15T10:00-11:00"]);
  });
  it("lets a long task start in the window and end after it", () => {
    expect(plan(focus, [task("Write", 15, "14:00", "17:00")])).toEqual(["Write 15T09:00-12:00"]);
    expect(plan(focus, [task("Class", 15, "11:30", "12:30", other), task("Write", 15, "14:00", "17:00")])).toEqual([]);
  });
  it("leaves the 10-minute buffer after a long task", () => {
    const tasks = [task("Class", 15, "10:30", "11:00", other), task("Write", 15, "14:00", "15:30")];
    expect(plan(focus, tasks)).toEqual(["Write 15T09:00-10:30"]);
    expect(plan(focus, tasks, { ...hours, buffer: true })).toEqual([]);
  });
});

describe("more time", () => {
  it("makes tasks end later, unless the next one or the end of the day is in the way", () => {
    expect(plan(longer, [
      task("Gym", 15, "09:00", "10:00"), task("Gym", 16, "09:00", "10:00"), task("Class", 16, "10:15", "11:00", other), task("Gym", 17, "19:00", "20:00"),
    ])).toEqual(["Gym 15T09:00-10:30"]);
  });
});

it("refuses requests that aren't from our buttons", () => {
  expect(planRequest.safeParse(focus).success).toBe(true);
  expect(planRequest.safeParse({ ...focus, window: { from: 11, to: 9 } }).success).toBe(false);
  expect(planRequest.safeParse({ ...longer, minutes: 9999 }).success).toBe(false);
  expect(planRequest.safeParse({ type: "buffer" }).success).toBe(false);
});
