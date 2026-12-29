import { describe, expect, it, vi } from "vitest";
import { answer, MAX_ROUNDS, NO_PLAN, PLAN_TEXT, type AssistantInput } from "./assistant";
import type { OwnTask } from "./check";
import type { ChatReply, ChatTurn } from "./provider";

const at = (day: number, time: string) => new Date(`2027-01-0${day}T${time}:00+01:00`);
const own = (p: Partial<OwnTask>): OwnTask => ({
  taskId: "gym-id", occurrenceDate: "2027-01-05", repeating: false, title: "Gym", color: "#22B07D", isPrivate: false, done: false,
  start: at(5, "17:00"), end: at(5, "18:00"), ...p,
});
const input: AssistantInput = {
  message: "Plan my essay",
  history: [],
  now: at(4, "12:00"),
  hours: { tz: "Africa/Lagos", workStart: "08:00", workEnd: "20:00", buffer: false },
  defaultMinutes: 60,
  categories: [{ id: "c1", name: "Study", color: "#E0A100" }],
  habits: "",
};
const says = (text: string): ChatReply => ({ text, toolCalls: [] });
const calls = (name: string, args: unknown): ChatReply => ({ text: "", toolCalls: [{ id: "call", name, args: JSON.stringify(args) }] });
const plan = (start: string, end: string) => calls("propose_changes", { changes: [{ action: "add", title: "Essay", category: "Study", start, end }] });
const good = plan("2027-01-05T09:00", "2027-01-05T10:00");
const clash = plan("2027-01-05T17:00", "2027-01-05T18:00");

async function ask(replies: ChatReply[], p: Partial<AssistantInput> = {}, tasks = [own({})]) {
  const seen: { system: string; turns: ChatTurn[] }[] = [];
  const chat = vi.fn(async (i: { system: string; turns: ChatTurn[] }) => {
    seen.push({ system: i.system, turns: [...i.turns] });
    return replies[Math.min(seen.length, replies.length) - 1];
  });
  const result = await answer({ ...input, ...p }, { chat, loadTasks: async () => tasks, newId: () => "new-id" });
  return { result, seen };
}

describe("the assistant", () => {
  it("shows a checked plan after one request", async () => {
    const { result, seen } = await ask([good]);
    expect(result.text).toBe(PLAN_TEXT);
    expect(result.changes).toHaveLength(1);
    expect(seen).toHaveLength(1);
  });

  it("sends a bad plan back to be fixed", async () => {
    const { result, seen } = await ask([clash, good]);
    expect(result.changes).toHaveLength(1);
    expect(seen[1].turns.at(-1)).toMatchObject({ role: "tool", text: expect.stringContaining('overlaps "Gym"') });
  });

  it("gives up kindly, and never shows a plan that failed", async () => {
    const { result, seen } = await ask([clash]);
    expect(result).toEqual({ text: NO_PLAN, changes: null });
    expect(seen).toHaveLength(MAX_ROUNDS);
  });

  it("doesn't let the model claim it changed something", async () => {
    expect((await ask([says("I've added your essay on Tuesday."), good])).result.changes).toHaveLength(1);
    expect((await ask([says("I have moved Gym.")])).result.text).toBe(NO_PLAN);
  });

  it("says what overlaps when the user asked for an overlap", async () => {
    const { result } = await ask([clash], { message: "Essay at the same time as gym please" });
    expect(result.text).toBe(`Essay overlaps Gym. ${PLAN_TEXT}`);
  });

  it("sends private tasks as Busy, and no database ids", async () => {
    const { seen } = await ask([says("Hello")], {}, [own({ title: "Therapy", isPrivate: true })]);
    expect(seen[0].system).toContain('"Busy"');
    expect(seen[0].system).not.toContain("Therapy");
    expect(seen[0].system).not.toContain("gym-id");
  });

  it("mentions habits only when given some", async () => {
    expect((await ask([says("Hi")])).seen[0].system).not.toContain("habits");
    expect((await ask([says("Hi")], { habits: "Health: usually starts around 17:00" })).seen[0].system).toContain("around 17:00");
  });

  it("answers its tools, and survives bad arguments", async () => {
    const replies = [calls("find_free_time", { from: "2027-01-05", to: "2027-01-05", minutes: 60 }), calls("list_tasks", { from: "soon", to: 3 }), says("**Tuesday** is free.")];
    const { result, seen } = await ask(replies);
    expect(seen[1].turns.at(-1)).toMatchObject({ text: "Tue 2027-01-05T08:00 to 2027-01-05T17:00\nTue 2027-01-05T18:00 to 2027-01-05T20:00" });
    expect(seen[2].turns.at(-1)).toMatchObject({ text: expect.stringContaining("real dates") });
    expect(result).toEqual({ text: "Tuesday is free.", changes: null });
  });
});
