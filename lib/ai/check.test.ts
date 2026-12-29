import { describe, expect, it } from "vitest";
import { allowedBy, checkChanges, checkProposal, readProposal, type CheckContext, type OwnTask, type ProposalInput } from "./check";

const tz = "Africa/Lagos"; // UTC+1, no clock changes
const at = (day: number, time: string) => new Date(`2027-01-${String(day).padStart(2, "0")}T${time}:00+01:00`);

function task(p: Partial<OwnTask> & { start: Date; end: Date }): OwnTask {
  return { taskId: "gym", occurrenceDate: "2027-01-05", repeating: false, title: "Gym", color: "#22B07D", isPrivate: false, done: false, ...p };
}
const gym = task({ start: at(5, "17:00"), end: at(5, "18:00") });

function context(p: Partial<CheckContext> = {}): CheckContext {
  let n = 0;
  return {
    now: at(4, "12:00"),
    hours: { tz, workStart: "08:00", workEnd: "20:00", buffer: false },
    categories: [{ id: "c-study", name: "Study", color: "#E0A100" }],
    refs: new Map([["t1", gym]]),
    existing: [gym],
    allowed: { overlap: false, anyTime: false },
    newId: () => `new-${++n}`,
    ...p,
  };
}
const add = (start: string, end: string, p: object = {}) => ({ action: "add" as const, title: "Essay", category: "Study", start, end, ...p });
const move = (start: string, end: string, task = "t1") => ({ action: "move" as const, task, start, end });
const check = (changes: ProposalInput["changes"], p: Partial<CheckContext> = {}) => checkProposal({ changes }, context(p));
function problems(changes: ProposalInput["changes"], p: Partial<CheckContext> = {}) {
  const r = check(changes, p);
  return r.ok ? "" : r.problems.join("\n");
}

describe("reading the model's text", () => {
  it.each([
    ["not JSON", "add a task"],
    ["no changes", '{"changes":[]}'],
    ["an unknown action", '{"changes":[{"action":"delete","task":"t1","start":"x","end":"y"}]}'],
    ["a missing time", '{"changes":[{"action":"add","title":"A","start":"2027-01-05T09:00"}]}'],
    ["too many changes", JSON.stringify({ changes: Array(21).fill(add("2027-01-05T09:00", "2027-01-05T10:00")) })],
  ])("refuses %s", (_, text) => expect(readProposal(text)).toBeNull());

  it("reads a good one, with nulls for fields it didn't need", () => {
    expect(readProposal(JSON.stringify({ changes: [add("a", "b", { task: null })] }))?.changes).toHaveLength(1);
  });
});

describe("a good plan", () => {
  it("adds a task at the user's local time", () => {
    const r = check([add("2027-01-05T09:00", "2027-01-05T10:30", { category: "study" })]);
    expect(r).toMatchObject({
      ok: true,
      overlaps: [],
      changes: [{ type: "add", task_id: "new-1", title: "Essay", category_id: "c-study", color: "#E0A100", start_at: "2027-01-05T08:00:00.000Z", end_at: "2027-01-05T09:30:00.000Z" }],
    });
  });

  it("moves a task, remembering where it was", () => {
    expect(check([move("2027-01-06T17:00", "2027-01-06T18:00")])).toMatchObject({
      ok: true,
      changes: [{ type: "move", task_id: "gym", occurrence_date: "2027-01-05", from_start: gym.start.toISOString(), title: "Gym" }],
    });
  });

  it("can use the time a moved task leaves free, and touch the next task", () => {
    expect(check([move("2027-01-06T17:00", "2027-01-06T18:00"), add("2027-01-05T17:00", "2027-01-05T18:00")]).ok).toBe(true);
    expect(check([add("2027-01-05T16:00", "2027-01-05T17:00")]).ok).toBe(true);
  });
});

describe("dates and times", () => {
  it.each([
    ["a date that doesn't exist", "2027-02-30T09:00", "2027-02-30T10:00", "real dates"],
    ["words", "tomorrow", "later", "real dates"],
    ["an end before the start", "2027-01-05T10:00", "2027-01-05T09:00", "end must be after"],
    ["no length", "2027-01-05T10:00", "2027-01-05T10:00", "end must be after"],
    ["the past", "2027-01-04T09:00", "2027-01-04T10:00", "has passed"],
    ["over a year ahead", "2028-06-01T09:00", "2028-06-01T10:00", "a year ahead"],
    ["over 24 hours", "2027-01-06T09:00", "2027-01-07T10:00", "24 hours"],
    ["before working hours", "2027-01-05T07:30", "2027-01-05T08:30", "between 08:00 and 20:00"],
    ["after working hours", "2027-01-05T19:30", "2027-01-05T20:30", "between 08:00 and 20:00"],
  ])("refuses %s", (_, start, end, why) => expect(problems([add(start, end)])).toContain(why));

  it("refuses a time the clocks skip", () => {
    const hours = { tz: "Europe/London", workStart: "00:00", workEnd: "23:59", buffer: false };
    expect(problems([add("2027-03-28T01:30", "2027-03-28T03:00")], { hours })).toContain("real dates");
  });

  it("allows other hours when the user named a time", () => {
    expect(check([add("2027-01-05T21:00", "2027-01-05T22:00")], { allowed: { overlap: false, anyTime: true } }).ok).toBe(true);
  });
});

describe("whose task it is", () => {
  it("refuses a task that isn't one of the user's", () => {
    expect(problems([move("2027-01-06T09:00", "2027-01-06T10:00", "t9")])).toContain("one of the user's tasks");
    expect(problems([move("2027-01-06T09:00", "2027-01-06T10:00", "0b9f5a8e-1111-4222-8333-444455556666")])).toContain("one of the user's tasks");
  });
  it("refuses a category that isn't the user's, and a missing title", () => {
    expect(problems([add("2027-01-05T09:00", "2027-01-05T10:00", { category: "Secret" })])).toContain("one of: Study");
    expect(problems([add("2027-01-05T09:00", "2027-01-05T10:00", { title: "  " })])).toContain("title");
  });
});

describe("moves that make no sense", () => {
  it("refuses finished, past, unchanged and repeated moves", () => {
    const with1 = (t: OwnTask) => ({ refs: new Map([["t1", t]]), existing: [t] });
    expect(problems([move("2027-01-06T09:00", "2027-01-06T10:00")], with1({ ...gym, done: true }))).toContain("already done");
    expect(problems([move("2027-01-06T09:00", "2027-01-06T10:00")], with1(task({ start: at(3, "09:00"), end: at(3, "10:00") })))).toContain("already over");
    expect(problems([move("2027-01-05T17:00", "2027-01-05T18:00")])).toContain("already at that time");
    expect(problems([move("2027-01-06T09:00", "2027-01-06T10:00"), move("2027-01-07T09:00", "2027-01-07T10:00")])).toContain("twice");
  });
});

describe("overlaps", () => {
  const clash = [add("2027-01-05T17:30", "2027-01-05T18:30")];

  it("refuses one with a task in the calendar", () => expect(problems(clash)).toContain('"Essay" overlaps "Gym"'));
  it("refuses one inside the plan", () => {
    expect(problems([add("2027-01-06T09:00", "2027-01-06T10:00"), add("2027-01-06T09:30", "2027-01-06T10:30", { title: "Read" })])).toContain('"Read" overlaps "Essay"');
  });
  it("allows it when the user asked, and says so", () => {
    expect(check(clash, { allowed: { overlap: true, anyTime: false } })).toMatchObject({ ok: true, overlaps: ["Essay overlaps Gym."] });
  });
  it("never tells the model a private task's name", () => {
    const text = problems(clash, { existing: [{ ...gym, title: "Therapy", isPrivate: true }] });
    expect(text).toContain("overlaps Busy");
    expect(text).not.toContain("Therapy");
  });
  it("is checked again on Keep, against the calendar as it is then", () => {
    const r = check([add("2027-01-06T09:00", "2027-01-06T10:00")]);
    if (!r.ok) throw new Error("should pass");
    const later = { ...context(), allowed: { overlap: false, anyTime: true } };
    expect(checkChanges(r.changes, later).problems).toEqual([]);
    const taken = task({ taskId: "x", title: "Call", start: at(6, "09:30"), end: at(6, "10:00") });
    expect(checkChanges(r.changes, { ...later, existing: [taken] }).problems).toHaveLength(1);
  });
});

describe("10-minute buffer", () => {
  const long = task({ start: at(5, "09:00"), end: at(5, "10:30") });
  const hours = { tz, workStart: "08:00", workEnd: "20:00", buffer: true };
  const right = [add("2027-01-05T10:30", "2027-01-05T11:00")];

  it("is needed after a task longer than an hour, only when switched on", () => {
    expect(problems(right, { hours, existing: [long] })).toContain("10 minutes free");
    expect(check([add("2027-01-05T10:40", "2027-01-05T11:00")], { hours, existing: [long] }).ok).toBe(true);
    expect(check(right, { existing: [long] }).ok).toBe(true);
  });
  it("also counts when the plan's own task is the long one", () => {
    expect(problems([add("2027-01-05T15:00", "2027-01-05T17:00")], { hours })).toContain("10 minutes free");
  });
});

describe("what the user's words allow", () => {
  it.each([
    ["Plan my week", "", false, false],
    ["Put reading at the same time as gym", "", true, false],
    ["Plan my essay but don't overlap my classes", "", false, false],
    ["Dinner at 9 PM on Friday", "", false, true],
    ["Yes", "That would overlap Gym. Is that okay?", true, false],
    ["No", "That would overlap Gym. Is that okay?", false, false],
    ["Yes", "I can plan three essay blocks. Shall I?", false, false],
  ])("%s / %s", (message, last, overlap, anyTime) => expect(allowedBy(message, last)).toEqual({ overlap, anyTime }));
});
