/**
 * A short summary of when the user usually finishes each kind of task, worked out in code.
 * Only made when "Let AI learn from my habits" is on. Holds category names and times, never task names.
 */
import { toLocal } from "./zoned";

/** Fewer finished tasks than this says nothing about a habit. */
const ENOUGH = 3;

export function habitSummary(done: { category: string; start: Date }[], tz: string): string {
  const byCategory = new Map<string, number[]>();
  for (const t of done) {
    const [h, m] = toLocal(t.start, tz).split("T")[1].split(":").map(Number);
    byCategory.set(t.category, [...(byCategory.get(t.category) ?? []), h * 60 + m]);
  }
  return [...byCategory]
    .filter(([, starts]) => starts.length >= ENOUGH)
    .map(([category, starts]) => {
      const middle = [...starts].sort((a, b) => a - b)[Math.floor(starts.length / 2)];
      const hh = String(Math.floor(middle / 60)).padStart(2, "0");
      return `${category}: usually starts around ${hh}:${String(middle % 60).padStart(2, "0")}`;
    })
    .join("\n");
}
