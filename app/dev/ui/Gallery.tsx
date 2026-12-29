"use client";

import { useState, type ReactNode } from "react";
import {
  AddAvatar,
  Avatar,
  BellIcon,
  BottomSheet,
  BottomTabBar,
  Button,
  CalendarAddIcon,
  CategoryPill,
  ChatBubble,
  Checkbox,
  Chip,
  CloseIcon,
  ColorSwatchPicker,
  DayTimeline,
  EmptyBars,
  EmptyIconTile,
  ChoiceList,
  EmptyState,
  LoadingBlocks,
  LoadNote,
  LoadProblem,
  FullScreenModal,
  IconButton,
  MonthGrid,
  NowCard,
  PauseIcon,
  PlayIcon,
  ProgressBar,
  SegmentedControl,
  SendIcon,
  SettingsGroup,
  SettingsList,
  SettingsRow,
  ShareIcon,
  Sidebar,
  SidebarCategories,
  SidebarSection,
  StatTile,
  TaskRow,
  TextArea,
  TextField,
  TimerRing,
  Toast,
  Toggle,
  WeekGrid,
  YearGrid,
  BackIcon,
  ChevronRightIcon,
  type CalendarEvent,
  type Tab,
  type WeekDay,
} from "@/components/ui";
import { DEFAULT_CATEGORIES, PALETTE } from "@/lib/utils/color";

/* ---------- Sample data (from the designs, "today" = Mon 14 Dec 2026) ---------- */

const C = Object.fromEntries(DEFAULT_CATEGORIES.map((c) => [c.name, c.color])) as Record<string, string>;

const DAY_TASKS: { t: string; s: number; e: number; k: string }[] = [
  { t: "Morning planning", s: 8.5, e: 9, k: "Personal" },
  { t: "Advisor meeting", s: 10, e: 11, k: "Work" },
  { t: "Literature review", s: 12.5, e: 13.5, k: "Research" },
  { t: "UPS class", s: 14, e: 15, k: "Classes" },
  { t: "Gym", s: 17, e: 18, k: "Health" },
  { t: "CFA reading", s: 19, e: 20.5, k: "Study" },
];

/** 12.5 → "12:30 PM" (phone) or "12:30 pm" (desktop), as the designs write times. */
function fmt(h: number, desktop: boolean) {
  const hh = Math.floor(h);
  const mi = Math.round((h - hh) * 60);
  const h12 = ((hh + 11) % 12) + 1;
  const ampm = hh < 12 ? "AM" : "PM";
  return `${h12}:${String(mi).padStart(2, "0")} ${desktop ? ampm.toLowerCase() : ampm}`;
}

function events(list: typeof DAY_TASKS, desktop: boolean, withCategory = false): CalendarEvent[] {
  return list.map((x, i) => ({
    id: `${x.t}-${i}`,
    title: x.t,
    color: C[x.k],
    start: x.s,
    end: x.e,
    timeLabel: `${fmt(x.s, desktop)} – ${fmt(x.e, desktop)}${withCategory ? ` · ${x.k}` : ""}`,
  }));
}

const WEEK_DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function weekDays(desktop: boolean): WeekDay[] {
  return WEEK_DOW.map((dow, i) => {
    const date = 14 + i;
    const list = DAY_TASKS.filter((_, j) => date === 14 || ((date + j) % 3 !== 0 && (i < 5 || j >= 4)));
    return {
      dow: desktop ? dow : dow[0],
      date,
      fullLabel: `${dow} ${date} December`,
      isToday: date === 14,
      events: events(list, desktop),
    };
  });
}

const MONTH_DOTS: Record<number, string[]> = {};
const MONTH_TASKS: Record<number, { title: string; color: string }[]> = {};
for (let d = 1; d <= 31; d++) {
  const dow = new Date(2026, 11, d).getDay();
  const list = DAY_TASKS.filter((_, i) => d === 14 || ((d + i) % 3 !== 0 && ((dow !== 0 && dow !== 6) || i >= 4)));
  MONTH_DOTS[d] = list.map((x) => C[x.k]);
  MONTH_TASKS[d] = list.map((x) => ({ title: x.t, color: C[x.k] }));
}

/* ---------- Page layout helpers ---------- */

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-divider py-8">
      <div>
        <h2 className="text-20 font-semibold">{title}</h2>
        {note && <p className="mt-1 text-13 text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Demo({ label, children, phone, grey }: { label: string; children: ReactNode; phone?: boolean; grey?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-11 font-semibold tracking-[0.5px] text-muted uppercase">{label}</span>
      <div className={phone ? "w-[390px] max-w-full" : undefined}>
        {grey ? <div className="rounded-16 bg-row p-4">{children}</div> : children}
      </div>
    </div>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-start gap-6">{children}</div>;
}

/* ---------- The gallery ---------- */

export function Gallery() {
  const [view, setView] = useState<"year" | "month" | "week" | "day">("month");
  const [auth, setAuth] = useState<"in" | "up">("in");
  const [range, setRange] = useState<"week" | "month" | "year">("week");
  const [toggles, setToggles] = useState({ a: true, b: false });
  const [steps, setSteps] = useState([true, true, false, false]);
  const [filters, setFilters] = useState<Record<string, boolean>>({ Research: true, Classes: true, Study: false, Health: true, Work: true, Personal: true });
  const [rowColor, setRowColor] = useState("#4F7CFF");
  const [gridColor, setGridColor] = useState("#22B07D");
  const [quick, setQuick] = useState<string[]>(["Gym"]);
  const [selDay, setSelDay] = useState(17);
  const [sheet, setSheet] = useState(false);
  const [chat, setChat] = useState(false);
  const [decided, setDecided] = useState<"pending" | "kept" | "undone">("pending");
  const [tab, setTab] = useState<Tab>("home");
  const [notif, setNotif] = useState({ remind: true, digest: true, friends: true, buffer: false, ai: true });

  const proposal = {
    items: [
      { when: "Wed 9:00 – 10:30", title: "Assignment 2", color: C.Classes },
      { when: "Thu 9:00 – 10:30", title: "Assignment 2", color: C.Classes },
      { when: "Thu 5:00 – 6:00", title: "Gym (kept)", color: C.Health },
    ],
    onKeep: () => setDecided("kept"),
    onUndo: () => setDecided("undone"),
    status: decided,
  };

  return (
    <main className="mx-auto max-w-[1360px] px-5 py-8 lg:px-9">
      <header className="pb-6">
        <p className="text-13 text-muted">Developer page · not in the live app</p>
        <h1 className="text-30 font-semibold tracking-[-0.4px]">UI kit</h1>
        <p className="mt-1 text-14 text-secondary">
          Every component in components/ui, in each state the designs use. Sample text is taken from the designs.
        </p>
      </header>

      <Section title="Button" note="primary · outline · soft · white · danger · danger text. Sizes are the heights the designs use.">
        <Row>
          <Demo label="Primary">
            <div className="flex flex-wrap items-center gap-3">
              <Button size={32}>Keep</Button>
              <Button size={34}>Reschedule research</Button>
              <Button size={40}>Cheer them on</Button>
              <Button size={44}>Mark as done</Button>
              <Button size={46} icon={<ShareIcon size={18} />}>Share invite link</Button>
              <Button size={52}>Save task</Button>
              <Button size={54}>Sign in</Button>
            </div>
          </Demo>
        </Row>
        <Row>
          <Demo label="Outline">
            <div className="flex flex-wrap items-center gap-3">
              <Button size={38} variant="outline" radius={12}>Edit</Button>
              <Button size={42} variant="outline">Settings</Button>
              <Button size={50} variant="outline">Continue with Google</Button>
              <Button size={52} variant="outline" textSize={14} weight="medium">Start focus</Button>
            </div>
          </Demo>
          <Demo label="Soft">
            <div className="flex flex-wrap items-center gap-3">
              <Button size={32} variant="soft">Undo</Button>
              <Button size={34} variant="soft">Cheer</Button>
              <Button size={38} variant="soft">Copy</Button>
              <Button size={40} variant="soft">Send a nudge</Button>
            </div>
          </Demo>
        </Row>
        <Row>
          <Demo label="White (on tints)" grey>
            <div className="flex flex-wrap items-center gap-3">
              <Button size={40} variant="white" radius="full" textSize={13}>Edit</Button>
              <Button size={44} variant="white">+15 min</Button>
              <Button size={48} variant="white">Start focus</Button>
            </div>
          </Demo>
          <Demo label="Danger">
            <div className="flex flex-wrap items-center gap-3">
              <Button size={50} variant="danger">Delete account</Button>
              <Button size={46} variant="dangerText">Delete task</Button>
            </div>
          </Demo>
          <Demo label="Disabled">
            <div className="flex flex-wrap items-center gap-3">
              <Button size={44} disabled>Mark as done</Button>
              <Button size={44} variant="outline" disabled>Start focus</Button>
            </div>
          </Demo>
        </Row>
      </Section>

      <Section title="IconButton" note="Round, icon only, with an aria-label. Sizes 36 to 84.">
        <div className="flex flex-wrap items-center gap-4">
          <IconButton label="Previous" size={36}><BackIcon size={16} strokeWidth={2.2} /></IconButton>
          <IconButton label="Next" size={36}><ChevronRightIcon size={16} strokeWidth={2.2} /></IconButton>
          <IconButton label="Close" size={36}><CloseIcon size={16} /></IconButton>
          <IconButton label="Back" size={40}><BackIcon size={18} /></IconButton>
          <IconButton label="Notifications" size={44}><BellIcon size={20} /></IconButton>
          <IconButton label="Notifications" size={44} dot><BellIcon size={20} /></IconButton>
          <IconButton label="Send" size={48} tone="primary"><SendIcon size={18} /></IconButton>
          <IconButton label="Add 5 minutes" size={60}><span className="text-13 font-semibold">+5</span></IconButton>
          <IconButton label="Pause" size={84} tone="primary"><PauseIcon /></IconButton>
          <IconButton label="Start" size={84} tone="primary"><PlayIcon /></IconButton>
          <div className="rounded-16 bg-row p-3">
            <IconButton label="Back" size={40} tone="white"><BackIcon size={18} /></IconButton>
          </div>
        </div>
      </Section>

      <Section title="TextField" note="Labelled field (48 / 50px), round chat box, desktop search. The border turns black on focus.">
        <Row>
          <Demo label="Field 48 (Add task)" phone>
            <div className="flex flex-col gap-3">
              <TextField label="Task name" placeholder="e.g. Write chapter 2" />
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Date" defaultValue="Mon, 14 Dec" />
                <TextField label="Time" defaultValue="3:00 – 4:00 PM" />
              </div>
            </div>
          </Demo>
          <Demo label="Field 50 (Sign in)" phone>
            <div className="flex flex-col gap-3.5">
              <TextField label="Email" size={50} type="email" placeholder="you@email.com" />
              <TextField label="Password" size={50} type="password" placeholder="At least 8 characters" />
            </div>
          </Demo>
        </Row>
        <Row>
          <Demo label="Chat (phone)" phone>
            <div className="flex items-center gap-2.5">
              <TextField variant="pill" label="Message" placeholder="Ask anything about your week" />
              <IconButton label="Send" size={48} tone="primary"><SendIcon size={18} /></IconButton>
            </div>
          </Demo>
          <Demo label="Chat (desktop panel)" grey>
            <div className="flex w-[340px] gap-2">
              <TextField variant="pill" size={46} label="Message" placeholder="Ask about your week" />
              <IconButton label="Send" size={46} tone="primary"><SendIcon size={18} /></IconButton>
            </div>
          </Demo>
          <Demo label="Search (desktop)">
            <TextField variant="search" label="Search tasks" placeholder="Search tasks" />
          </Demo>
          <Demo label="TextArea (Edit sheet notes)" phone>
            <TextArea label="Notes" placeholder="Anything to remember" />
          </Demo>
        </Row>
      </Section>

      <Section title="Toast" note="A failed save. The designs draw no error state, so it uses the primary button colours.">
        <Demo label="Shown in place here (fixed at the bottom of the screen in the app)" phone>
          <div className="relative h-16 [&>div]:absolute [&>div]:inset-x-0 [&>div]:bottom-0">
            <Toast message="Couldn't save that. Check your connection and try again." onDismiss={() => {}} />
          </div>
        </Demo>
      </Section>

      <Section title="SegmentedControl">
        <Row>
          <Demo label="Phone (Calendar)" phone>
            <SegmentedControl
              label="Calendar view"
              value={view}
              onChange={setView}
              options={[
                { value: "year", label: "Year" },
                { value: "month", label: "Month" },
                { value: "week", label: "Week" },
                { value: "day", label: "Day" },
              ]}
            />
          </Demo>
          <Demo label="Large (Sign in)" phone>
            <SegmentedControl
              label="Account"
              size="large"
              shadow={false}
              value={auth}
              onChange={setAuth}
              options={[
                { value: "in", label: "Sign in" },
                { value: "up", label: "Create account" },
              ]}
            />
          </Demo>
        </Row>
        <Row>
          <Demo label="Desktop (Calendar)">
            <div className="w-80">
              <SegmentedControl
                label="Calendar view"
                size="desktop"
                value={view}
                onChange={setView}
                options={[
                  { value: "year", label: "Year" },
                  { value: "month", label: "Month" },
                  { value: "week", label: "Week" },
                  { value: "day", label: "Day" },
                ]}
              />
            </div>
          </Demo>
          <Demo label="Desktop (Profile, no shadow)">
            <div className="w-70">
              <SegmentedControl
                label="Range"
                size="desktop"
                shadow={false}
                value={range}
                onChange={setRange}
                options={[
                  { value: "week", label: "Week" },
                  { value: "month", label: "Month" },
                  { value: "year", label: "Year" },
                ]}
              />
            </div>
          </Demo>
        </Row>
      </Section>

      <Section title="Toggle">
        <div className="flex items-center gap-6">
          <Toggle label="Example on" checked={toggles.a} onChange={(v) => setToggles({ ...toggles, a: v })} />
          <Toggle label="Example off" checked={toggles.b} onChange={(v) => setToggles({ ...toggles, b: v })} />
          <Toggle label="Disabled" checked={false} onChange={() => {}} disabled />
        </div>
      </Section>

      <Section title="Checkbox" note="Round (tasks, display only) · rounded square (steps) · filter (desktop calendar).">
        <Row>
          <Demo label="Round (partner tasks)">
            <div className="flex flex-col gap-2 w-80">
              <TaskRow variant="partner" time="9:30 AM" title="Thesis writing" color={C.Research} done />
              <TaskRow variant="partner" time="3:00 PM" title="Read 2 papers" color={C.Research} />
            </div>
          </Demo>
          <Demo label="Steps" phone>
            <div className="flex flex-col gap-2.5">
              {["Pick 5 papers", "Skim abstracts", "Write a summary of each", "Note gaps for chapter 2"].map((s, i) => (
                <Checkbox
                  key={s}
                  variant="step"
                  color={C.Research}
                  checked={steps[i]}
                  onChange={(v) => setSteps(steps.map((x, j) => (j === i ? v : x)))}
                >
                  {s}
                </Checkbox>
              ))}
            </div>
          </Demo>
          <Demo label="Filters">
            <div className="flex flex-col gap-1">
              {DEFAULT_CATEGORIES.map((c) => (
                <Checkbox
                  key={c.name}
                  variant="filter"
                  color={c.color}
                  checked={filters[c.name]}
                  onChange={(v) => setFilters({ ...filters, [c.name]: v })}
                >
                  {c.name}
                </Checkbox>
              ))}
            </div>
          </Demo>
        </Row>
      </Section>

      <Section title="ColorSwatchPicker">
        <Row>
          <Demo label="Row with custom button (Add task)" phone>
            <ColorSwatchPicker
              label="Colour"
              colors={DEFAULT_CATEGORIES.map((c) => c.color)}
              value={rowColor}
              onChange={setRowColor}
              onCustom={() => {}}
            />
          </Demo>
          <Demo label="Palette grid (Task colours)" phone>
            <ColorSwatchPicker
              label="Colour for Health"
              layout="grid"
              colors={PALETTE.map((p) => p.hex)}
              value={gridColor}
              onChange={setGridColor}
            />
          </Demo>
        </Row>
      </Section>

      <Section title="Chip and CategoryPill">
        <Row>
          <Demo label="Outline (phone · desktop)">
            <div className="flex flex-wrap gap-2">
              <Chip>Plan my week</Chip>
              <Chip>Undo changes</Chip>
              <Chip size="desktop">Find free time</Chip>
            </div>
          </Demo>
          <Demo label="Outline as a choice (Edit sheet Repeats)">
            <div className="flex flex-wrap gap-2">
              <Chip selected={false}>Never</Chip>
              <Chip selected>Weekdays</Chip>
            </div>
          </Demo>
          <Demo label="Soft">
            <Chip variant="soft">Today</Chip>
          </Demo>
        </Row>
        <Demo label="Quick start (tap to add / remove)" phone>
          <div className="flex flex-wrap gap-2">
            {[
              ["Morning routine", C.Personal],
              ["Study block", C.Research],
              ["Gym", C.Health],
              ["Class", C.Classes],
              ["Read", C.Study],
              ["Plan tomorrow", C.Work],
            ].map(([l, c]) => (
              <Chip
                key={l}
                variant="quick"
                color={c}
                selected={quick.includes(l)}
                onClick={() => setQuick(quick.includes(l) ? quick.filter((x) => x !== l) : [...quick, l])}
              >
                {l}
              </Chip>
            ))}
          </div>
        </Demo>
        <Row>
          <Demo label="Pill on tint (Task details)" grey>
            <div className="rounded-12 p-3" style={{ background: "#4F7CFF1A" }}>
              <CategoryPill name="Research" color={C.Research} />
            </div>
          </Demo>
          <Demo label="Pill tinted (Focus timer)">
            <CategoryPill name="Research" color={C.Research} background="tint" />
          </Demo>
          <Demo label="Status">
            <CategoryPill name="Notifications paused" color={C.Health} background="status" />
          </Demo>
        </Row>
      </Section>

      <Section title="Avatar">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name="Tolu A." color={C.Research} size={38} />
          <Avatar name="Maya R." color={C.Classes} size={44} />
          <Avatar name="Kemi O." color={C.Health} size={44} />
          <Avatar name="Fiyin" size={44} />
          <Avatar name="Fiyin" size={64} />
          <Avatar name="Fiyin" size={72} />
          <div className="flex items-center">
            <Avatar name="Fiyin" size={72} gap />
            <AddAvatar />
          </div>
        </div>
      </Section>

      <Section title="ProgressBar">
        <div className="flex max-w-105 flex-col gap-4">
          <ProgressBar label="Tolu A. progress" value={0.6} color={C.Research} />
          <div className="rounded-16 p-4" style={{ background: "#4F7CFF1A" }}>
            <ProgressBar label="Literature review progress" value={0.42} color={C.Research} height={6} track="white" />
          </div>
          <ProgressBar label="Research share" value={0.37} color={C.Research} height={10} track="chip" />
          <ProgressBar label="Empty" value={0} color={C.Work} />
          <ProgressBar label="Full" value={1} color={C.Health} />
        </div>
      </Section>

      <Section title="TaskRow">
        <Row>
          <Demo label="Up next (phone)" phone>
            <div className="flex flex-col gap-2.5">
              <TaskRow variant="upNext" time="2:00 PM" title="UPS class" meta="1 hr · Classes" color={C.Classes} href="#" />
              <TaskRow variant="upNext" time="5:00 PM" title="Gym" meta="1 hr · Health" color={C.Health} />
            </div>
          </Demo>
          <Demo label="Calendar day list (phone)" phone>
            <div className="flex flex-col gap-2.5">
              <TaskRow variant="tinted" time="12:30 PM – 1:30 PM" title="Literature review" meta="Research" color={C.Research} />
              <TaskRow variant="tinted" time="5:00 PM – 6:00 PM" title="Gym" meta="Health" color={C.Health} />
            </div>
          </Demo>
        </Row>
        <Demo label="Up next (desktop)">
          <div className="flex max-w-[520px] flex-col gap-3">
            <TaskRow variant="upNextDesktop" time="7:00 PM" title="CFA reading" meta="1 hr 30" color={C.Study} />
            <TaskRow variant="upNextDesktop" time="9:00 PM" title="Call home" meta="30 min" color={C.Personal} />
          </div>
        </Demo>
      </Section>

      <Section title="NowCard">
        <Row>
          <Demo label="Phone" phone>
            <NowCard
              title="Literature review"
              color={C.Research}
              category="Research"
              timeRange="12:30 – 1:30 PM"
              progress={0.42}
              timeLeft="35 min left"
              detailHref="#"
            />
          </Demo>
        </Row>
        <Demo label="Desktop">
          <NowCard
            size="desktop"
            title="Literature review"
            color={C.Research}
            category="Research"
            timeRange="12:30 – 1:30 PM"
            steps="2 of 4 steps done"
            progress={0.42}
            focusHref="#"
          />
        </Demo>
      </Section>

      <Section title="BottomSheet and FullScreenModal" note="Open them; Esc, the backdrop or the close / back button closes them.">
        <div className="flex gap-3">
          <Button size={44} onClick={() => setSheet(true)}>Open Add task sheet</Button>
          <Button size={44} variant="outline" onClick={() => setChat(true)}>Open AI chat</Button>
        </div>
        <BottomSheet open={sheet} onClose={() => setSheet(false)} title="New task">
          <TextField label="Task name" placeholder="e.g. Write chapter 2" />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Date" defaultValue="Mon, 14 Dec" />
            <TextField label="Time" defaultValue="3:00 – 4:00 PM" />
          </div>
          <div className="flex flex-col gap-2.5">
            <span className="text-12 font-medium text-muted">Colour</span>
            <ColorSwatchPicker
              label="Colour"
              colors={DEFAULT_CATEGORIES.map((c) => c.color)}
              value={rowColor}
              onChange={setRowColor}
              onCustom={() => {}}
            />
          </div>
          <Button size={52} onClick={() => setSheet(false)}>Save task</Button>
        </BottomSheet>
        <FullScreenModal
          open={chat}
          onClose={() => setChat(false)}
          title="Planning assistant"
          subtitle="Knows your calendar and habits"
          footer={
            <>
              <div className="flex gap-2 overflow-x-auto">
                <Chip>Plan my week</Chip>
                <Chip>Find free time</Chip>
                <Chip>Undo changes</Chip>
              </div>
              <div className="flex items-center gap-2.5">
                <TextField variant="pill" label="Message" placeholder="Ask anything about your week" />
                <IconButton label="Send" size={48} tone="primary"><SendIcon size={18} /></IconButton>
              </div>
            </>
          }
        >
          <ChatBubble from="assistant">
            You have 6 free hours this week, mostly Wednesday and Thursday morning. Want me to block time for your Assignment 2 write-up?
          </ChatBubble>
          <ChatBubble from="user">Yes, mornings please. Keep gym on Thursday.</ChatBubble>
          <ChatBubble from="assistant" proposal={proposal}>Here&apos;s a plan:</ChatBubble>
        </FullScreenModal>
      </Section>

      <Section title="ChatBubble" note="Proposals always say “Here’s a plan:” and show Keep / Undo (DECISIONS #1).">
        <Row>
          <Demo label="Phone" phone>
            <div className="flex flex-col gap-3">
              <ChatBubble from="assistant">You have 6 free hours this week. Want me to block time for Assignment 2?</ChatBubble>
              <ChatBubble from="user">Yes, mornings please. Keep gym on Thursday.</ChatBubble>
              <ChatBubble from="assistant" proposal={proposal}>Here&apos;s a plan:</ChatBubble>
            </div>
          </Demo>
          <Demo label="Desktop panel">
            <div className="flex w-[380px] flex-col gap-3 bg-row p-6">
              <ChatBubble from="assistant" surface="desktop">You have 6 free hours this week. Want me to block time for Assignment 2?</ChatBubble>
              <ChatBubble from="user" surface="desktop">Yes, mornings please. Keep gym on Thursday.</ChatBubble>
              <ChatBubble from="assistant" surface="desktop" proposal={proposal}>Here&apos;s a plan:</ChatBubble>
            </div>
          </Demo>
        </Row>
        <Button size={34} variant="soft" onClick={() => setDecided("pending")}>Reset Keep / Undo</Button>
      </Section>

      <Section title="BottomTabBar" note="Each state shown by changing the current tab (links are live).">
        <Demo label="Phone" phone>
          <div className="flex flex-col gap-3">
            <SegmentedControl
              label="Current tab"
              value={tab}
              onChange={setTab}
              options={[
                { value: "home", label: "Home" },
                { value: "calendar", label: "Calendar" },
                { value: "friends", label: "Friends" },
                { value: "profile", label: "Profile" },
              ]}
            />
            <BottomTabBar active={tab} />
          </div>
        </Demo>
      </Section>

      <Section title="Sidebar" note="Home version (categories) and Calendar version (mini month, filters, 24px gaps).">
        <div className="flex flex-wrap gap-6">
          <div className="flex h-[640px] rounded-16 border border-divider">
            <Sidebar active="home" onNewTask={() => setSheet(true)}>
              <SidebarCategories categories={DEFAULT_CATEGORIES} />
            </Sidebar>
          </div>
          <div className="flex rounded-16 border border-divider">
            <Sidebar active="calendar" onNewTask={() => setSheet(true)} compact>
              <section className="flex flex-col gap-2 px-1">
                <h2 className="pl-1 text-13 font-semibold">December 2026</h2>
                <MonthGrid size="mini" year={2026} month={11} today={14} range={[14, 20]} />
              </section>
              <SidebarSection title="Show categories" gap="sm">
                {DEFAULT_CATEGORIES.map((c) => (
                  <Checkbox
                    key={c.name}
                    variant="filter"
                    color={c.color}
                    checked={filters[c.name]}
                    onChange={(v) => setFilters({ ...filters, [c.name]: v })}
                  >
                    {c.name}
                  </Checkbox>
                ))}
              </SidebarSection>
            </Sidebar>
          </div>
        </div>
      </Section>

      <Section title="StatTile">
        <Row>
          <Demo label="Phone" phone>
            <div className="grid grid-cols-3 gap-2.5">
              <StatTile value="32" label="tasks done this week" />
              <StatTile value="21.5h" label="time on tasks" />
              <StatTile value="5" label="day streak" />
            </div>
          </Demo>
        </Row>
        <Demo label="Desktop (up · down · neutral trend)">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
            <StatTile size="desktop" value="32" label="tasks done" trend="+6 on last week" trendTone="up" />
            <StatTile size="desktop" value="21.5h" label="time on tasks" trend="+2.5h on last week" trendTone="up" />
            <StatTile size="desktop" value="82%" label="on time" trend="−4% on last week" trendTone="down" />
            <StatTile size="desktop" value="5" label="day streak" trend="Best: 12 days" />
          </div>
        </Demo>
      </Section>

      <Section title="EmptyState">
        <Row>
          <Demo label="Empty Home (framed)" phone>
            <EmptyState
              framed
              size="md"
              picture={<EmptyBars colors={[C.Research, C.Classes, C.Health]} />}
              title="Your day is wide open"
              body="Add one task to get started, or tell the assistant what your week looks like."
              actions={
                <div className="flex w-full flex-col gap-2.5">
                  <Button size={50}>Add your first task</Button>
                  <Button size={50} variant="outline">Plan my week with AI</Button>
                </div>
              }
            />
          </Demo>
          <Demo label="Empty Calendar (Connect calendar hidden)" phone>
            <EmptyState
              picture={
                <EmptyIconTile>
                  <CalendarAddIcon size={26} />
                </EmptyIconTile>
              }
              title="Nothing planned for today"
              body="Tap any date to add a task, or connect a calendar you already use."
              actions={
                <Button size={46} textSize={13} fullWidth>
                  Add a task
                </Button>
              }
            />
          </Demo>
          <Demo label="Empty Friends" phone>
            <EmptyState
              size="lg"
              picture={
                <div className="flex items-center">
                  <Avatar name="Fiyin" size={72} gap />
                  <AddAvatar />
                </div>
              }
              title="Plans stick better with a partner"
              body="Invite someone you trust. You'll see each other's day and can cheer each other on."
            />
          </Demo>
        </Row>
      </Section>

      <Section title="LoadingBlocks, LoadNote and LoadProblem">
        <div className="flex w-97.5 flex-col gap-4">
          <LoadingBlocks />
          <LoadNote status="loading" loading="Loading your tasks…" error="" onRetry={() => {}} />
          <LoadNote status="error" loading="" error="Couldn't load your notifications." onRetry={() => {}} />
          <LoadProblem title="Couldn't load your friends" onRetry={() => {}} />
        </div>
      </Section>

      <Section title="ChoiceList">
        <div className="w-87.5">
          <ChoiceDemo />
        </div>
      </Section>

      <Section title="SettingsRow">
        <Row>
          <Demo label="Grouped (Settings)" phone>
            <div className="flex flex-col gap-5.5">
              <SettingsGroup title="Planning">
                <SettingsRow kind="value" label="Week starts on" value="Monday" />
                <SettingsRow kind="value" label="Working hours" value="8 AM – 8 PM" />
                <SettingsRow
                  kind="toggle"
                  label="Add buffer between tasks"
                  hint="10 minutes after anything longer than an hour"
                  checked={notif.buffer}
                  onChange={(v) => setNotif({ ...notif, buffer: v })}
                />
              </SettingsGroup>
              <SettingsGroup title="Notifications">
                <SettingsRow kind="toggle" label="Task reminders" hint="10 minutes before each task" checked={notif.remind} onChange={(v) => setNotif({ ...notif, remind: v })} />
                <SettingsRow kind="toggle" label="Morning summary" hint="Your day at a glance at 7 AM" checked={notif.digest} onChange={(v) => setNotif({ ...notif, digest: v })} />
              </SettingsGroup>
              <SettingsGroup title="Privacy and AI">
                <SettingsRow kind="value" label="Friends can see" value="Task names" />
                <SettingsRow kind="toggle" label="Let AI learn from my habits" hint="Used for suggestions and planning. Never shared with friends." checked={notif.ai} onChange={(v) => setNotif({ ...notif, ai: v })} />
                <SettingsRow kind="value" label="Download my data" />
              </SettingsGroup>
            </div>
          </Demo>
          <Demo label="List (Profile)" phone>
            <SettingsList>
              <SettingsRow
                kind="list"
                label="Task colours"
                href="#"
                right={
                  <span className="flex gap-1">
                    {[C.Research, C.Classes, C.Health, C.Work].map((c) => (
                      <span key={c} className="size-3 rounded-full" style={{ background: c }} />
                    ))}
                  </span>
                }
              />
              <SettingsRow kind="list" label="Settings" href="#" right="Account, privacy, AI" />
              <SettingsRow kind="list" label="Notifications" right="10 min before" />
              <SettingsRow kind="list" label="Sign out" tone="signOut" />
            </SettingsList>
          </Demo>
        </Row>
      </Section>

      <Section title="MonthGrid" note="Tap a date to select it. Today is the 14th.">
        <Row>
          <Demo label="Phone (dots, selected ring)" phone>
            <MonthGrid year={2026} month={11} today={14} selected={selDay} onSelect={setSelDay} dots={MONTH_DOTS} />
          </Demo>
          <Demo label="Phone (empty month)" phone>
            <MonthGrid year={2026} month={11} today={14} />
          </Demo>
        </Row>
        <Demo label="Desktop">
          <div className="flex h-[640px] flex-col">
            <MonthGrid size="desktop" year={2026} month={11} today={14} tasks={MONTH_TASKS} />
          </div>
        </Demo>
        <Demo label="Week starting Sunday">
          <div className="w-[390px]">
            <MonthGrid year={2026} month={11} weekStart="sun" today={14} dots={MONTH_DOTS} />
          </div>
        </Demo>
      </Section>

      <Section title="WeekGrid">
        <Demo label="Phone" phone>
          <WeekGrid days={weekDays(false)} />
        </Demo>
        <Demo label="Desktop (current-time line at 1:06 pm)">
          <WeekGrid size="desktop" days={weekDays(true)} now={13.1} />
        </Demo>
      </Section>

      <Section title="DayTimeline">
        <Row>
          <Demo label="Phone" phone>
            <DayTimeline label="Monday 14 December" events={events(DAY_TASKS, false)} />
          </Demo>
          <Demo label="Desktop (current-time line)">
            <div className="w-[640px]">
              <DayTimeline size="desktop" label="Monday 14 December" events={events(DAY_TASKS, true, true)} now={13.1} />
            </div>
          </Demo>
        </Row>
      </Section>

      <Section title="YearGrid">
        <Row>
          <Demo label="Phone" phone>
            <YearGrid year={2026} today={{ month: 11, day: 14 }} />
          </Demo>
        </Row>
        <Demo label="Desktop">
          <YearGrid size="desktop" year={2026} today={{ month: 11, day: 14 }} />
        </Demo>
      </Section>

      <Section title="TimerRing">
        <Row>
          <Demo label="Running">
            <TimerRing remaining={1104 / 1500} color={C.Research} clock="18:24" status="Focusing" />
          </Demo>
          <Demo label="Paused">
            <TimerRing remaining={0.25} color={C.Health} clock="06:15" status="Paused · tap play" />
          </Demo>
          <Demo label="Full">
            <TimerRing remaining={1} color={C.Classes} clock="25:00" status="Paused · tap play" />
          </Demo>
        </Row>
      </Section>
    </main>
  );
}

function ChoiceDemo() {
  const [day, setDay] = useState<"mon" | "sun">("mon");
  return (
    <ChoiceList
      label="Week starts on"
      options={[
        { value: "mon", label: "Monday" },
        { value: "sun", label: "Sunday" },
      ]}
      value={day}
      onChange={setDay}
    />
  );
}
