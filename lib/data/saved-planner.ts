/**
 * The last planner, remembered on this device (localStorage), so the app opens with your tasks at
 * once instead of waiting for the database. The store shows it first, then loads the real thing.
 *
 * Only your own tasks, categories and settings are kept: never partners' plans, notifications or the
 * assistant chat. It belongs to one account, and is removed on sign-out and whenever a page opens
 * with nobody signed in.
 */
import type { OccurrenceRow } from "./db";
import type { TaskRowWithSteps } from "./rows";
import type { Category, Settings } from "./types";

const KEY = "buddy-planner";
/** Add 1 when the shape of SavedPlanner (or of what is in it) changes: older copies are then ignored. */
const VERSION = 1;
/** Older copies aren't shown: too much may have changed, and later months would be missing. */
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export type SavedPlanner = {
  userId: string;
  /** Repeating tasks were worked out in this timezone */
  timezone: string;
  hasPassword: boolean;
  settings: Settings;
  categories: Category[];
  rows: Record<string, TaskRowWithSteps>;
  occs: OccurrenceRow[];
  months: string[];
};

/** Private windows and full storage throw: then nothing is remembered, and the app works as before. */
function quietly<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

export function forgetPlanner(): void {
  quietly(() => localStorage.removeItem(KEY));
}

export function savePlanner(planner: SavedPlanner, now = Date.now()): void {
  // An empty planner isn't kept: "Your day is wide open" must never flash over tasks added elsewhere.
  if (Object.keys(planner.rows).length === 0) return forgetPlanner();
  const saved = quietly(() => {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, savedAt: now, planner }));
    return true;
  });
  if (!saved) forgetPlanner(); // no room: an old copy is worse than none
}

/** The saved planner of this account, or null. Anything that isn't exactly right is removed. */
export function readPlanner(userId: string, timezone: string, now = Date.now()): SavedPlanner | null {
  const saved = quietly(() => {
    const text = localStorage.getItem(KEY);
    return text ? (JSON.parse(text) as { version: number; savedAt: number; planner: SavedPlanner }) : null;
  });
  const fits =
    saved?.version === VERSION &&
    Math.abs(now - saved.savedAt) < MAX_AGE_MS &&
    saved.planner?.userId === userId &&
    saved.planner.timezone === timezone;
  if (fits) return saved.planner;
  forgetPlanner();
  return null;
}
