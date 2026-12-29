import { addDays, format } from "date-fns";
import { describe, expect, it } from "vitest";
import { buildSuggestions, minutesOver, windowLabel } from "./suggestions";
import type { TaskView } from "./types";

const NOW = new Date(2026, 11, 16, 12);
const cat = (name: string) => ({ id: name.toLowerCase(), name, color: "#4F7CFF" });
/** A one-off task `days` from today. */
function task(title: string, days: number, from: number, to: number, o: Partial<TaskView> & { cat?: string } = {}): TaskView {
  const day = (h: number) => {
    const d = addDays(NOW, days);
    d.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0);
    return d;
  };
  const date = format(day(from), "yyyy-MM-dd");
  const category = cat(o.cat ?? "Research");
  return {
    id: `${title}_${date}`, taskId: title, occurrenceDate: date, title, categoryId: category.id, category,
    start: day(from), end: day(to), done: true, repeat: "none", rule: { freq: "none", interval: 1, days: [], until: null },
    seriesStart: day(from), seriesEnd: day(to), reminderMinutes: null, isPrivate: false, steps: [], notes: "", ...o,
  };
}
const times = <T,>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i + 1));
const find = (id: string, tasks: TaskView[], focus = {}, buffer = false) => buildSuggestions(tasks, focus, NOW, buffer).find((s) => s.id === id);

describe("best focus hours", () => {
  const good = times(5, (i) => task(`Read ${i}`, -i, 9.5, 10));
  const bad = times(3, (i) => task(`Late ${i}`, -i, 15, 16, { done: false }));
  const next = task("Paper", 1, 14, 16, { done: false });

  it("names the window and moves the category planned outside it", () => {
    const s = find("focus", [...good, ...bad, next])!;
    expect(s.title).toBe("You focus best between 9 and 11 AM");
    expect(s.body).toBe("You finished 5 of 5 tasks that started in that window, and 0% at other times. Move research there.");
    expect(s.cta).toBe("Reschedule research");
    expect(s.action).toEqual({ type: "move", categoryId: "research", window: { from: 9, to: 11 } });
  });
  it("needs 5 tasks inside, 3 outside, and a clear lead", () => {
    expect(find("focus", [...good.slice(1), ...bad, next])).toBeUndefined();
    expect(find("focus", [...good, ...bad.slice(1), next])).toBeUndefined();
    expect(find("focus", [...good, ...bad.map((t) => ({ ...t, done: true })), next])).toBeUndefined();
  });
  it("needs something to move", () => {
    expect(find("focus", [...good, ...bad])).toBeUndefined();
    expect(find("focus", [...good, ...bad, task("Paper", 1, 10, 12, { done: false })])).toBeUndefined();
    expect(find("focus", [...good, ...bad, task("Paper", 8, 14, 16, { done: false })])).toBeUndefined();
  });
  it("ignores history older than 4 weeks", () => {
    expect(find("focus", [...good.map((t) => ({ ...t, start: addDays(t.start, -28), end: addDays(t.end, -28) })), ...bad, next])).toBeUndefined();
  });
  it("words windows across noon and midnight", () => {
    expect([windowLabel(9, 11), windowLabel(11, 13), windowLabel(12, 14), windowLabel(22, 24)]).toEqual([
      "9 and 11 AM", "11 AM and 1 PM", "12 and 2 PM", "10 PM and 12 AM",
    ]);
  });
});

describe("tasks that keep slipping", () => {
  const gym = (days: number, o: Partial<TaskView> = {}) => task("Gym", days, 17, 18, { cat: "Health", ...o });
  const next = gym(1, { done: false });

  it("counts days not done", () => {
    const s = find("slip", [gym(-1, { done: false }), gym(-2, { done: false }), gym(-3), next])!;
    expect(s.title).toBe("Gym slipped 2 of 3 times in the last 4 weeks");
    expect(s.desktopTitle).toBe("Gym slipped 2 of 3 times");
    expect(s.body).toBe("Evening sessions keep getting pushed. Try a morning slot instead.");
    expect(s.cta).toBe("Try mornings");
    expect(s.action).toEqual({ type: "move", title: "Gym", window: "morning" });
  });
  it("counts a repeating day moved later, but not one moved earlier or only made longer", () => {
    const series = { repeat: "daily" as const, seriesStart: new Date(2026, 10, 1, 17), seriesEnd: new Date(2026, 10, 1, 18) };
    const moved = (days: number, from: number, to: number) => ({ ...task("Gym", days, from, to, { cat: "Health" }), ...series });
    expect(find("slip", [moved(-1, 19, 20), moved(-2, 19, 20), next])?.desktopTitle).toBe("Gym slipped 2 of 2 times");
    expect(find("slip", [moved(-1, 15, 16), moved(-2, 17, 18.25), next])).toBeUndefined();
  });
  it("needs 2 slips and at least half", () => {
    expect(find("slip", [gym(-1, { done: false }), next])).toBeUndefined();
    expect(find("slip", [gym(-1, { done: false }), gym(-2, { done: false }), gym(-3), gym(-4), gym(-5), next])).toBeUndefined();
  });
  it("doesn't judge today, and needs a next one to move", () => {
    const early = (days: number) => task("Walk", days, 8, 9, { done: false });
    expect(find("slip", [early(0), early(-1), task("Walk", 1, 8, 9, { done: false })])).toBeUndefined();
    expect(find("slip", [gym(-1, { done: false }), gym(-2, { done: false })])).toBeUndefined();
  });
  it("offers afternoons for a morning task", () => {
    const run = (days: number) => task("Run", days, 7, 8, { done: false });
    const s = find("slip", [run(-1), run(-2), run(1)])!;
    expect(s.cta).toBe("Try afternoons");
    expect(s.body).toBe("Morning sessions keep getting pushed. Try an afternoon slot instead.");
  });
});

describe("tasks that run over", () => {
  const long = times(3, (i) => task(`Class ${i}`, -i, 9, 10.5, { cat: "Classes" }));
  const short = times(3, (i) => task(`Class ${i}`, -i, 9, 10, { cat: "Classes" }));
  const next = task("Class", 1, 9, 10, { cat: "Classes", done: false });
  const focus = (tasks: TaskView[], minutes: number) => Object.fromEntries(tasks.map((t) => [t.id, minutes * 60]));

  it("measures a longer day and the focus timer, whichever is more", () => {
    const t = task("Class", -1, 9, 10.25, { repeat: "daily", seriesStart: new Date(2026, 10, 1, 9), seriesEnd: new Date(2026, 10, 1, 10) });
    expect(minutesOver(t, 0)).toBe(15);
    expect(minutesOver(t, 80 * 60)).toBe(20);
    expect(minutesOver(short[0], 30 * 60)).toBe(0);
  });
  it("offers buffers after long tasks", () => {
    const s = find("over", long, focus(long, 120))!;
    expect(s.title).toBe("Classes tasks run 30 min over");
    expect(s.cta).toBe("Add buffers");
    expect(s.action).toEqual({ type: "buffer" });
  });
  it("offers more time when the buffer can't help: short tasks, or already on", () => {
    expect(find("over", [...short, next], focus(short, 80))?.action).toEqual({ type: "longer", categoryId: "classes", minutes: 20 });
    expect(find("over", [...long, next], focus(long, 120), true)?.cta).toBe("Plan more time");
    expect(find("over", short, focus(short, 80))).toBeUndefined();
  });
  it("needs 3 times and 10 minutes on average", () => {
    expect(find("over", long, focus(long.slice(1), 120))).toBeUndefined();
    expect(find("over", long, focus(long, 96))).toBeUndefined();
  });
});

it("suggests nothing for a new account", () => {
  expect(buildSuggestions([], {}, NOW, false)).toEqual([]);
});
