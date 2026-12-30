import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "./rows";
import { forgetPlanner, readPlanner, savePlanner, type SavedPlanner } from "./saved-planner";

const NOW = new Date("2026-12-14T12:00:00Z").getTime();
const DAY = 24 * 60 * 60 * 1000;
const TZ = "Africa/Lagos";
const planner = {
  userId: "u1",
  timezone: TZ,
  hasPassword: true,
  settings: DEFAULT_SETTINGS,
  categories: [{ id: "c1", name: "Study", color: "#E0A100" }],
  rows: { t1: { id: "t1", title: "Read" } },
  occs: [],
  months: ["2026-12"],
} as unknown as SavedPlanner;

let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("the saved planner", () => {
  it("comes back for the same account", () => {
    savePlanner(planner, NOW);
    expect(readPlanner("u1", TZ, NOW + DAY)).toEqual(planner);
  });

  it("is never shown to another account, and is removed", () => {
    savePlanner(planner, NOW);
    expect(readPlanner("u2", TZ, NOW)).toBeNull();
    expect(store.size).toBe(0);
  });

  it("isn't used when it is old, or from another timezone", () => {
    savePlanner(planner, NOW);
    expect(readPlanner("u1", TZ, NOW + 15 * DAY)).toBeNull();
    savePlanner(planner, NOW);
    expect(readPlanner("u1", "Europe/London", NOW)).toBeNull();
  });

  it("isn't used when it is damaged or from another version of the app", () => {
    for (const text of ["{oops", "null", "{}", JSON.stringify({ version: 0, savedAt: NOW, planner })]) {
      store.set("buddy-planner", text);
      expect(readPlanner("u1", TZ, NOW)).toBeNull();
    }
  });

  it("doesn't keep an empty planner", () => {
    savePlanner(planner, NOW);
    savePlanner({ ...planner, rows: {} }, NOW);
    expect(store.size).toBe(0);
  });

  it("can be forgotten", () => {
    savePlanner(planner, NOW);
    forgetPlanner();
    expect(readPlanner("u1", TZ, NOW)).toBeNull();
  });

  it("does nothing, without failing, when storage is blocked or full", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(() => savePlanner(planner, NOW)).not.toThrow();
    expect(readPlanner("u1", TZ, NOW)).toBeNull();
  });
});
