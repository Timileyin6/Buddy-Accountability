/**
 * Sample data for Phase 4 (no database yet). Every name, time and number is copied from the
 * designs, so the screens can be compared with them. Phase 5 replaces this file with Supabase.
 *
 * "Now" is fixed at Monday 14 December 2026, 12:55 PM: Literature review (12:30 – 1:30 PM)
 * then has 35 minutes left, as in the Home design.
 */
import type {
  AppNotification,
  Category,
  ChatMessage,
  Partner,
  PartnerTask,
  Settings,
  Stats,
  Suggestion,
  Task,
} from "./types";

export const MOCK_NOW = new Date(2026, 11, 14, 12, 55);

export const INVITE_CODE = "k7m2q9xd4p";

export const CATEGORIES: Category[] = [
  { id: "research", name: "Research", color: "#4F7CFF" },
  { id: "classes", name: "Classes", color: "#FF8A3D" },
  { id: "study", name: "Study", color: "#E0A100" },
  { id: "health", name: "Health", color: "#22B07D" },
  { id: "work", name: "Work", color: "#A66CFF" },
  { id: "personal", name: "Personal", color: "#FF5C7A" },
];

export const SETTINGS: Settings = {
  name: "Fiyin",
  email: "fiyin@example.com",
  location: "Lagos",
  memberSince: "Oct 2026",
  weekStart: "mon",
  defaultTaskMinutes: 60,
  workStart: "8 AM",
  workEnd: "8 PM",
  autoBuffer: false,
  shareLevel: "full",
  aiLearning: true,
  reminders: true,
  reminderMinutes: 10,
  morningSummary: true,
  friendActivity: true,
  weeklySummary: true,
  streakAlerts: true,
};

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
      out.push({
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
      });
    });
  }
  // Home's "Up next" ends with this one.
  out.push({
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
  });
  return out;
}

export const TASKS: Task[] = makeTasks();

/** The task the Task details and Focus timer designs show. */
export const LIT_REVIEW_ID = "t-12-14-2";

/* ---------- Partners ---------- */

const T = (time: string, title: string, color: string, done: 0 | 1): PartnerTask => ({ time, title, color, done: !!done });

const TOLU_WEEK = [
  [T("8:00 AM", "Morning run", "#22B07D", 1), T("9:30 AM", "Thesis writing", "#4F7CFF", 1), T("1:00 PM", "Lab meeting", "#A66CFF", 1), T("3:00 PM", "Read 2 papers", "#4F7CFF", 0), T("6:00 PM", "Cook dinner", "#FF5C7A", 0)],
  [T("9:00 AM", "Thesis writing", "#4F7CFF", 0), T("2:00 PM", "TA office hours", "#A66CFF", 0), T("6:00 PM", "Gym", "#22B07D", 0)],
  [T("10:00 AM", "Data analysis", "#4F7CFF", 0), T("4:00 PM", "Call mum", "#FF5C7A", 0)],
  [T("8:00 AM", "Gym", "#22B07D", 0), T("11:00 AM", "Thesis writing", "#4F7CFF", 0)],
  [T("9:00 AM", "Group meeting", "#A66CFF", 0), T("3:00 PM", "Gym", "#22B07D", 0)],
  [T("10:00 AM", "Market run", "#FF5C7A", 0)],
  [T("5:00 PM", "Plan next week", "#E0A100", 0)],
];

const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function week(today: PartnerTask[], rest: PartnerTask[][] = []) {
  return DOW.map((dow, i) => ({ dow, date: 14 + i, tasks: i === 0 ? today : (rest[i - 1] ?? []) }));
}

export const PARTNERS: Partner[] = [
  {
    id: "tolu",
    name: "Tolu A.",
    color: "#4F7CFF",
    streak: 12,
    status: "In: Thesis writing",
    shareLevel: "full",
    week: week(TOLU_WEEK[0], TOLU_WEEK.slice(1)),
    since: "Oct",
    goal: { title: "Gym 4 times this week", you: 2, them: 3, target: 4, color: "#22B07D" },
    weekProgress: [60, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "maya",
    name: "Maya R.",
    color: "#FF8A3D",
    streak: 5,
    status: "Free until 3 PM",
    shareLevel: "full",
    week: week([T("9:00 AM", "Stats lecture", "#FF8A3D", 1), T("11:00 AM", "Problem set", "#FF8A3D", 1), T("3:00 PM", "Gym", "#22B07D", 0)]),
    since: "Nov",
    goal: { title: "Finish 10 study blocks", you: 6, them: 4, target: 10, color: "#E0A100" },
    weekProgress: [67, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "kemi",
    name: "Kemi O.",
    color: "#22B07D",
    streak: 21,
    status: "In: Gym",
    shareLevel: "full",
    week: week([T("7:00 AM", "Gym", "#22B07D", 1), T("10:00 AM", "Client report", "#A66CFF", 1), T("2:00 PM", "Team call", "#A66CFF", 1), T("5:00 PM", "Spanish practice", "#E0A100", 0)]),
    since: "Sep",
    goal: { title: "No phone before 9 AM", you: 1, them: 1, target: 5, color: "#FF5C7A" },
    weekProgress: [75, 0, 0, 0, 0, 0, 0],
  },
  {
    id: "daniel",
    name: "Daniel K.",
    color: "#A66CFF",
    streak: 2,
    status: "No task right now",
    shareLevel: "full",
    week: week([T("10:00 AM", "Job applications", "#A66CFF", 0), T("4:00 PM", "Portfolio update", "#4F7CFF", 0)]),
    since: "Dec",
    goal: { title: "Send 5 job applications", you: 1, them: 0, target: 5, color: "#A66CFF" },
    weekProgress: [0, 0, 0, 0, 0, 0, 0],
  },
];

/** Desktop Friends → "Activity" */
export const ACTIVITY: string[] = [
  "Tolu finished Lab meeting · 2:05 PM",
  "Kemi cheered you on · 1:31 PM",
  "Maya added 3 study blocks · 11:40 AM",
];

/** The invite shown on Accept invite. */
export const INVITER = { name: "Tolu A.", color: "#4F7CFF" };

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
export const PROPOSAL_TASKS: Pick<Task, "title" | "categoryId" | "start" | "end">[] = [
  { title: "Assignment 2", categoryId: "classes", start: at(16, 9), end: at(16, 10.5) },
  { title: "Assignment 2", categoryId: "classes", start: at(17, 9), end: at(17, 10.5) },
];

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

/** Quick start chips (EmptyHome) → category (DECISIONS → Quick start). */
export const QUICK_START: { label: string; categoryId: string }[] = [
  { label: "Morning routine", categoryId: "personal" },
  { label: "Study block", categoryId: "research" },
  { label: "Gym", categoryId: "health" },
  { label: "Class", categoryId: "classes" },
  { label: "Read", categoryId: "study" },
  { label: "Plan tomorrow", categoryId: "work" },
];

/** "14 tasks" etc. on Task colours (counting real tasks arrives in Phase 7). */
export const CATEGORY_TASK_COUNTS: Record<string, number> = {
  research: 14,
  classes: 9,
  study: 7,
  health: 5,
  work: 4,
  personal: 6,
};

/** Accept invite: the preview of what the inviter will see of your day. */
export const INVITE_PREVIEW: PartnerTask[] = [
  { time: "9:00 AM", title: "Advisor meeting", color: "#A66CFF", done: false },
  { time: "12:30 PM", title: "Literature review", color: "#4F7CFF", done: false },
  { time: "5:00 PM", title: "Gym", color: "#22B07D", done: false },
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
