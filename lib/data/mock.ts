/**
 * Sample data copied from the designs. Tasks, categories and settings are real since Phase 7;
 * the sample tasks below stay only as test fixtures. Partners are real since Phase 10.
 * Chat (Phase 12) and Profile (Phase 13) are real too.
 *
 * "Now" is fixed at Monday 14 December 2026, 12:55 PM: Literature review (12:30 – 1:30 PM)
 * then has 35 minutes left, as in the Home design.
 */
import type { Category, Task } from "./types";

export const MOCK_NOW = new Date(2026, 11, 14, 12, 55);

export const CATEGORIES: Category[] = [
  { id: "research", name: "Research", color: "#4F7CFF" },
  { id: "classes", name: "Classes", color: "#FF8A3D" },
  { id: "study", name: "Study", color: "#E0A100" },
  { id: "health", name: "Health", color: "#22B07D" },
  { id: "work", name: "Work", color: "#A66CFF" },
  { id: "personal", name: "Personal", color: "#FF5C7A" },
];


/* ---------- Tasks ---------- */

type Template = { title: string; start: number; end: number; categoryId: string };

/** The day the Calendar designs repeat across December. */
const DAY: Template[] = [
  { title: "Morning planning", start: 8.5, end: 9, categoryId: "personal" },
  { title: "Advisor meeting", start: 10, end: 11, categoryId: "work" },
  { title: "Literature review", start: 12.5, end: 13.5, categoryId: "research" },
  { title: "UPS class", start: 14, end: 15, categoryId: "classes" },
  { title: "Gym", start: 17, end: 18, categoryId: "health" },
  { title: "CFA reading", start: 19, end: 20.5, categoryId: "study" },
];

function at(day: number, hours: number): Date {
  const h = Math.floor(hours);
  return new Date(2026, 11, day, h, Math.round((hours - h) * 60));
}

const LIT_REVIEW_STEPS = ["Pick 5 papers", "Skim abstracts", "Write a summary of each", "Note gaps for chapter 2"];

/** A sample occurrence in the Task shape (its own one-day "series"). */
function sample(t: Omit<Task, "taskId" | "occurrenceDate" | "rule" | "seriesStart" | "seriesEnd">): Task {
  const y = t.start.getFullYear();
  const m = String(t.start.getMonth() + 1).padStart(2, "0");
  const d = String(t.start.getDate()).padStart(2, "0");
  return {
    ...t,
    taskId: t.id,
    occurrenceDate: `${y}-${m}-${d}`,
    rule: { freq: t.repeat, interval: 1, days: [], until: null },
    seriesStart: t.start,
    seriesEnd: t.end,
  };
}

function makeTasks(): Task[] {
  const out: Task[] = [];
  for (let d = 1; d <= 31; d++) {
    const dow = new Date(2026, 11, d).getDay();
    const weekend = dow === 0 || dow === 6;
    DAY.forEach((t, i) => {
      // The same rule the Calendar design uses to vary the days.
      const show = d === 14 || ((d + i) % 3 !== 0 && (!weekend || i >= 4));
      if (!show) return;
      const isLit = t.title === "Literature review";
      out.push(sample({
        id: `t-12-${String(d).padStart(2, "0")}-${i}`,
        title: t.title,
        categoryId: t.categoryId,
        start: at(d, t.start),
        end: at(d, t.end),
        done: d < 14 || (d === 14 && t.end <= 12.5),
        repeat: isLit ? "weekdays" : "none",
        reminderMinutes: 10,
        isPrivate: false,
        steps: isLit
          ? LIT_REVIEW_STEPS.map((label, j) => ({ id: `s${j}`, label, done: d < 14 || j < 2 }))
          : [],
        notes: isLit
          ? "Focus on papers about reliance calibration from 2023 onward. Save quotes to the shared folder."
          : "",
      }));
    });
  }
  // Home's "Up next" ends with this one.
  out.push(sample({
    id: "t-12-14-call-home",
    title: "Call home",
    categoryId: "personal",
    start: at(14, 21),
    end: at(14, 21.5),
    done: false,
    repeat: "none",
    reminderMinutes: 10,
    isPrivate: false,
    steps: [],
    notes: "",
  }));
  return out;
}

export const TASKS: Task[] = makeTasks();

/** The task the Task details and Focus timer designs show. */
export const LIT_REVIEW_ID = "t-12-14-2";

/**
 * Accept invite: the example of what the inviter will see of your day, shown when you have
 * no tasks of your own today (otherwise your own non-private tasks are shown).
 */
export const INVITE_PREVIEW: { time: string; title: string; color: string }[] = [
  { time: "9:00 AM", title: "Advisor meeting", color: "#A66CFF" },
  { time: "12:30 PM", title: "Literature review", color: "#4F7CFF" },
  { time: "5:00 PM", title: "Gym", color: "#22B07D" },
];

/** Welcome: the three onboarding steps. */
export const WELCOME_STEPS = [
  {
    heading: "Your day, in one calm view",
    body: "See what you should be doing right now and what comes next. Colour each kind of task your way.",
    pills: ["Literature review", "Class at 2 PM", "Gym"],
  },
  {
    heading: "Let AI plan your week",
    body: "Tell the assistant what matters and it finds the time, moves things around and keeps it realistic.",
    pills: ["Find 6 free hours", "Block mornings", "Keep gym on Thu"],
  },
  {
    heading: "Stay on track together",
    body: "Invite a friend as an accountability partner. See each other’s day and cheer each other on.",
    pills: ["Tolu finished 4 tasks", "Maya cheered you", "5-day streak"],
  },
];
