/**
 * Sample data copied from the designs. Tasks, categories and settings are real since Phase 7;
 * the sample tasks below stay only as test fixtures. Partners are real since Phase 10.
 * Notifications, chat and stats are still used by the screens until their phases.
 *
 * "Now" is fixed at Monday 14 December 2026, 12:55 PM: Literature review (12:30 – 1:30 PM)
 * then has 35 minutes left, as in the Home design.
 */
import type {
  AppNotification,
  Category,
  ChatMessage,
  Stats,
  Suggestion,
  Task,
} from "./types";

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

/* ---------- Notifications ---------- */

export const NOTIFICATIONS: AppNotification[] = [
  { id: "n1", kind: "reminder", mark: "G", color: "#22B07D", text: "Gym starts in 10 minutes.", when: "4:50 PM", group: "Today", unread: true, actions: ["Start", "Snooze 15 min"], taskId: "t-12-14-4" },
  { id: "n2", kind: "ai_tip", mark: "AI", color: null, text: "You have 2 free hours on Thursday morning. Want me to plan something?", when: "1:05 PM", group: "Today", unread: true, actions: ["Plan it", "Not now"] },
  { id: "n3", kind: "cheer", mark: "T", color: "#4F7CFF", text: "Tolu cheered you on for finishing Literature review.", when: "1:31 PM", group: "Today", unread: true },
  { id: "n4", kind: "nudge", mark: "K", color: "#22B07D", text: "Kemi nudged you about CFA reading.", when: "11:20 AM", group: "Today", unread: false },
  { id: "n5", kind: "partner_joined", mark: "M", color: "#FF8A3D", text: "Maya accepted your invite. You are now accountability partners.", when: "Yesterday", group: "Earlier", unread: false },
  { id: "n6", kind: "streak", mark: "5", color: "#E0A100", text: "You hit a 5-day streak. Keep it going tomorrow.", when: "Yesterday", group: "Earlier", unread: false },
  { id: "n7", kind: "weekly_summary", mark: "AI", color: null, text: "Your weekly summary is ready. Research took the most time.", when: "Sun", group: "Earlier", unread: false },
];

/* ---------- AI chat ---------- */

/** DECISIONS #1: the assistant proposes ("Here's a plan:"), the user keeps or undoes. */
export const CHAT: ChatMessage[] = [
  {
    id: "m1",
    from: "assistant",
    text: "You have 6 free hours this week, mostly Wednesday and Thursday morning. Want me to block time for your Assignment 2 write-up?",
  },
  { id: "m2", from: "user", text: "Yes, mornings please. Keep gym on Thursday." },
  {
    id: "m3",
    from: "assistant",
    text: "Here's a plan:",
    proposal: {
      status: "pending",
      items: [
        { when: "Wed 9:00 – 10:30", title: "Assignment 2", color: "#FF8A3D" },
        { when: "Thu 9:00 – 10:30", title: "Assignment 2", color: "#FF8A3D" },
        { when: "Thu 5:00 – 6:00", title: "Gym (kept)", color: "#22B07D" },
      ],
    },
  },
];

/** The tasks the proposal above adds when kept. */

/* ---------- Profile ---------- */

export const STATS: Stats = {
  tasksDone: 32,
  tasksDoneTrend: "+6 on last week",
  hours: 21.5,
  hoursTrend: "+2.5h on last week",
  completion: 78,
  completionTrend: "−4% on last week",
  streak: 5,
  bestStreak: 12,
  byCategory: [
    { categoryId: "research", hours: 8 },
    { categoryId: "classes", hours: 5.5 },
    { categoryId: "study", hours: 4 },
    { categoryId: "health", hours: 2.5 },
    { categoryId: "work", hours: 1.5 },
  ],
  planned: [5, 4, 6, 4, 5, 2, 1.5],
  done: [4.5, 3, 5, 2.5, 4, 1.5, 1],
};

export const SUGGESTIONS: Suggestion[] = [
  {
    id: "focus",
    color: "#4F7CFF",
    title: "You focus best between 9 and 11 AM",
    desktopTitle: "You focus best between 9 and 11 AM",
    body: "Research sessions in that window ran on time 80% of the time. Move your deep work there.",
    desktopBody: "Research in that window ran on time 80% of the time. Move deep work there.",
    cta: "Reschedule research",
  },
  {
    id: "gym",
    color: "#22B07D",
    title: "Gym slipped 2 of 3 times this week",
    desktopTitle: "Gym slipped 2 of 3 times",
    body: "Evening sessions keep getting pushed. Try a 7 AM slot instead.",
    desktopBody: "Evening sessions keep getting pushed. Try a 7 AM slot instead.",
    cta: "Try mornings",
  },
  {
    id: "buffer",
    color: "#FF8A3D",
    title: "Classes tasks run 30 min over",
    desktopTitle: "Classes tasks run 30 min over",
    body: "Add a short buffer after each one so the rest of your day stays on track.",
    desktopBody: "Add a short buffer after each so the rest of your day stays on track.",
    cta: "Add buffers",
  },
];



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
