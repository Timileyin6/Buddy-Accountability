# Build plan — step by step with Claude Code

You will build the app in **16 phases** (Phase 4 has 4 parts). Each phase has a prompt you copy into Claude Code.
Do them in order, one at a time. Don't start a phase until the one before it works.

---

## How to work with Claude Code (read once)

1. **One phase per conversation.** When a phase is finished, start a fresh conversation
   (type `/clear`) before pasting the next prompt. A short, focused conversation makes fewer mistakes.
   Owner decisions live in `docs/DECISIONS.md`. Claude Code reads them as well.
2. **Plan first, then build.** Every prompt asks Claude Code for a plan before it writes code.
   Read the plan. If it makes sense, reply "Looks good, go ahead". If you don't understand
   something, ask "Explain step 3 in simple words" before you say yes.
3. **Check it yourself.** At the end of each phase, open the app in your browser
   (Claude Code will tell you the address, usually http://localhost:3000) and compare it with the designs.
4. **Save your progress.** Each phase ends with a commit (a saved checkpoint in Git).
   If a later phase breaks things, you can say: "Go back to the last commit."
5. **When something breaks**, paste the full error and say:
   "This error appeared when I did X. Explain what it means in simple words, then fix it."
   If the same error comes back twice, say: "Stop. List three possible causes and test each one."
6. **Never paste secret keys into the chat.** Put them in the `.env.local` file when Claude Code asks.
7. **Costs to know about:** everything is free at this size. Supabase, Vercel and GitHub have free
   plans, and the AI assistant (Phase 12) uses Groq's free tier, which needs no card. When you hit
   Groq's free limits, requests are refused rather than charged. If you get many users later, you
   can move to a paid AI provider by changing one file.

---

## Phase 0 — Set up your computer and accounts (you do this, about 1 hour)

1. Install **Node.js** (the "LTS" version) from nodejs.org.
2. Install **Git** from git-scm.com.
3. Install **Claude Code** by following the official guide at docs.claude.com.
4. Create free accounts on **GitHub**, **Supabase** and **Vercel** (sign in to Vercel with GitHub).
5. Make a folder called `planner` and unzip this kit into it. It should contain `CLAUDE.md`,
   `docs/` and `design/`.
6. **Design canvas.** The exported canvas page is in `design/screenshots/` (already done). Phase 4d
   uses it to take screenshots of every design automatically, so no PNG export is needed.
7. Open a terminal in the `planner` folder and type `claude` to start Claude Code.

---

## Phase 1 — Read the designs and confirm the plan

```
Read CLAUDE.md, docs/DESIGN_SPEC.md and docs/BUILD_PLAN.md, then read every file in design/
(and design/screenshots/ if it exists). Don't write any code yet.
Give me:
1. A list of every screen with a one-line summary of what it does.
2. Anything in the designs that is unclear or that contradicts the spec.
3. Any risks you see in the build plan.
Keep it in simple words. I'm a beginner.
```

Answer its questions before you move on.

## Phase 2 — Create the project

```
Phase 2. Create the Next.js project in this folder using the stack in CLAUDE.md
(TypeScript strict, Tailwind, ESLint). Set up:
- The Poppins font and the design tokens from docs/DESIGN_SPEC.md as Tailwind theme values
- Folders: app/, components/ui, components/screens, lib/data, lib/utils
- Scripts: dev, lint, typecheck, test (Vitest), e2e (Playwright)
- A basic PWA manifest and app icon placeholder
- Git: initialise and connect to a new GitHub repository. Tell me exactly what to click on GitHub.
Show me your plan first. When done, run lint, typecheck and test, then commit.
```

**Done when** `npm run dev` shows a blank white page in Poppins and the code is on GitHub.

## Phase 3 — Build the UI components

```
Phase 3. Build every component listed under "Components to build" in docs/DESIGN_SPEC.md,
in components/ui, matching the design files exactly (sizes, radii, colours, font weights).
Make a page at /dev/ui that shows every component in all its states, so I can check them.
No data or database yet. Plan first, then build, then run the checks and commit.
```

**Done when** /dev/ui looks like the pieces you see in the designs.

## Phase 4 — Build every screen with sample data (4 parts)

Do 4a, 4b, 4c and 4d one at a time, each in a fresh conversation. All of them use the components
from Phase 3 and sample data from lib/data/mock.ts (no database yet).

### Phase 4a — Phone: the four main tabs

```
Phase 4a. Build the phone layout (under 1024px) with the bottom tab bar, and these screens:
Home (Main) with the Add task sheet and the full-screen AI chat, Calendar with Year/Month/Week/Day
switching, Friends with expandable partners, Profile, and the three empty states.
Follow docs/DECISIONS.md (e.g. Keep/Undo in the chat, hidden "Connect calendar").
Plan first, then build, run the checks and commit.
```

### Phase 4b — Phone: all other screens

```
Phase 4b. Build the remaining phone screens: Welcome, Sign in / Create account (no Apple button),
Task details, Focus timer (starting at the task's length, +5, End, break, completion screen),
Notifications, Settings, Task colours, Friend's week and Accept invite. Every link and button
should go where the designs say. Plan first, then build, run the checks and commit.
```

### Phase 4c — Desktop: the four designed pages

```
Phase 4c. Build the desktop layout (1024px and wider) with the sidebar, and DesktopHome (with the
AI side panel and task search), DesktopCalendar (week view with category filters and the current-time
line), DesktopFriends and DesktopProfile (Week/Month/Year switch). Plan first, then commit.
```

### Phase 4d — Desktop: the extra designs and the visual check

```
Phase 4d. Build the extra desktop designs (design/Desktop*.html): Add task dialog, Task details side
panel, Focus timer, Notifications, Settings, Task colours, and the Calendar Year/Month/Day views.
Then write a Playwright script that:
1. opens design/screenshots/"Calendar planner app design.html" and screenshots each design frame
   (each <iframe> is titled with the screen name), plus each design/Desktop*.html page,
   into test-results/reference/
2. screenshots each of our pages at 390x844 and 1440x900 into test-results/screens/
3. builds one page, test-results/compare.html, showing design and app side by side.
List any differences you can see yourself and fix them. Plan first, then commit.
```

**Done when** every screen looks right on your phone (use the address Claude Code gives you on
the same Wi-Fi) and on your laptop. This is the most important visual check. Take your time.

## Phase 5 — Database

```
Phase 5. Set up Supabase. First give me numbered steps to create the project and find the
URL and keys, and tell me where to paste them in .env.local. Wait for me.
Then create migrations for the full data model in docs/DESIGN_SPEC.md, with:
- RLS on every table (owner-only by default)
- A trigger that creates a profile and the six default categories when a user signs up
- The expand_tasks function from "Repeating tasks" in the spec: the ONLY place that turns a
  repeating task into dates (with task_exceptions applied, in the owner's timezone)
- The get_partner_day and get_partner_week functions from the Privacy section, built on expand_tasks
- Generated TypeScript types
Write tests that prove user B cannot read user A's tasks, steps, notes or focus sessions,
that a 'busy' partner only ever sees "Busy", and that expand_tasks gives the right dates for each
repeat pattern (weekdays, weekly on Mon+Wed, monthly on the 31st, an end date, a clock change, a
skipped and a moved occurrence). Plan first, then commit.
```

## Phase 6 — Sign in and accounts

```
Phase 6. Add authentication: email and password, plus Google (no Apple).
Give me the exact steps to set up Google sign-in in Google Cloud and Supabase, and wait for me.
Connect the Welcome and Sign in screens, protect every app page, and add sign out.
Signed-out visitors land on Sign in. After a NEW account is created, show Welcome once, then Home
(see docs/DECISIONS.md). Show friendly error messages (wrong password, email taken).
Plan first, then test sign up, sign in and sign out end to end, then commit.
```

## Phase 7 — Tasks, categories and Home

```
Phase 7. Replace sample data with real data for tasks and categories:
- Add task sheet (title, date, time, colour/category), Task details (steps, notes, edit,
  delete, mark as done), Task colours screen
- Home: "Happening now" and "Up next" using the rules in Behaviours, and the empty Home
  state when there are no tasks
- Repeating tasks ("Weekdays" etc.) read through expand_tasks only, including completing, moving
  or deleting one occurrence ("This one / This and future / All")
- +15 min on the Now card, Quick start chips, task search, and the buffer setting
All data access through lib/data/. Plan first, add unit tests for the now/up-next logic, commit.
```

## Phase 8 — Calendar

```
Phase 8. Connect all calendar views (Year, Month, Week, Day) and the desktop week view to real
tasks, following Behaviours in the spec: month dots, blocks sized by time, current-time line,
Today/previous/next, tap a month or date to drill in, desktop category filters,
and the empty calendar state. Respect the user's week start setting and timezone.
Plan first, add tests for the date maths, commit.
```

## Phase 9 — Focus timer

```
Phase 9. Make the focus timer real: start from Task details or Home, save focus_sessions,
keep counting correctly if the phone locks or the tab is in the background (use timestamps,
not just a counter), +5 minutes, End, and the completion screen with Mark as done.
Plan first, test, commit.
```

## Phase 10 — Friends and accountability

```
Phase 10. Build the partner features:
- Invite links with a random 10-character code (never the user's name), Copy and Share
  (native share sheet on phones)
- Accept invite screen with the share-level choice, and the empty Friends state
- Partner list, Friend's week, desktop Friends, using ONLY the get_partner_* functions
- Cheer and nudge (create a notification for the other person), shared goals, activity feed
- Live updates with Supabase Realtime
- Remove a partner
Plan first. Write tests for the privacy rules again (private tasks, busy level). Commit.
```

## Phase 11 — Notifications

```
Phase 11. Build notifications:
- The Notifications screen with read/unread and Mark all read, plus the red dot on the bell
- Web push: service worker, permission prompt at a sensible moment (not on first load),
  saving push_subscriptions. Explain to me how to test it on Android and on iPhone
  (on iPhone it only works after "Add to Home Screen").
- Scheduled jobs on Supabase (pg_cron calling an Edge Function every minute), NOT Vercel cron:
  task reminders, Snooze 15 min, the 7 AM morning summary and the Sunday weekly summary, each in the
  user's own timezone, respecting the settings toggles, using reminder_log so nothing is sent twice
- Streak notifications (see docs/DECISIONS.md)
Plan first, tell me any account steps, then build, test and commit.
```

## Phase 12 — AI planning assistant

```
Phase 12. Build the planning assistant (mobile full-screen chat and the desktop side panel).
First give me steps to create a free Groq account and API key at console.groq.com, show me
where to see my free limits, and tell me what to put in .env.local. Wait for me.
Then:
- Put ALL AI code in lib/ai/provider.ts behind one interface (chat with tools), using Groq's
  OpenAI-compatible API and gpt-oss-120b (Groq retired its free Llama chat models in 2026). Nothing else in the app
  may import Groq directly, so I can switch provider later by changing this one file.
- A server route that sends the model only the user's tasks for the relevant dates
- Tools the model can use: list_tasks, find_free_time, propose_changes
- The assistant NEVER edits tasks directly. It creates an ai_proposal; the chat shows the
  proposed tasks with Keep and Undo buttons, as in the design
- Check every proposal in code before showing it (valid dates, no overlaps unless asked,
  task belongs to the user). Free models make more mistakes, so never trust the output as-is.
- Handle Groq's rate-limit error (429) with a friendly message like "The assistant is busy,
  try again in a minute", and add a per-user daily message limit
- Suggestion chips (Plan my week, Find free time), saved chat history
- Respect the "Let AI learn from my habits" setting
Plan first, add tests for the proposal checks, commit.
```

## Phase 13 — Profile analytics and suggestions

```
Phase 13. Make Profile (mobile and desktop) real: stats with change from last week,
time per category, planned vs done per day, streak, Week/Month/Year switch on desktop.
Suggestions: start with simple rules (best focus hours, tasks that keep slipping, tasks
that run over), each with a button that does what it says. Only use AI wording if the
user has AI learning switched on. Plan first, test the calculations, commit.
```

## Phase 14 — Settings and finishing touches

```
Phase 14. Finish Settings: edit name and email, change password, week start, default task
length, working hours, friends share level, notification toggles, AI learning toggle,
download my data (JSON), and delete account (with a confirm step that removes all their data).
Then check every screen for loading states, error states and empty states. Plan first, commit.
```

## Phase 15 — Quality check

```
Phase 15. Do a full quality pass, without adding features:
1. Accessibility: keyboard use, labels, contrast, 44px touch targets
2. Security: review every RLS policy and server route; confirm no secret reaches the browser
3. Run all tests and add any missing ones for the main user journeys (Playwright)
4. Performance: check page load on a slow phone connection
5. Run the Phase 4d comparison again and check every page against the designs
Give me a list of what you found and what you fixed. Commit.
```

## Phase 16 — Go live

```
Phase 16. Deploy to Vercel. Give me numbered steps for: connecting the GitHub repo, adding the
environment variables, adding the production URL to Supabase and Google sign-in settings,
and checking the Supabase scheduled jobs point at the live app. Wait for me at each account step.
Then walk me through installing the app on my phone from the live link and testing
sign-in, a reminder notification and an invite with a friend.
```

---

## If you change the design later
Update the files in `design/` (and the screenshots), then tell Claude Code:
"The design for <screen> changed. Compare design/<file> with the current page and update
only what is different."
