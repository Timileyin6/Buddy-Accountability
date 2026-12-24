# Owner decisions

Answers to the Phase 1 review (2026-12-14). These override the design files and DESIGN_SPEC
where they disagree. Items marked *(default)* were filled in by Claude Code. Change them if you like.

## App
- The app is called **Buddy**. Use it wherever a design says "[App name]".
- Invite links use the deployed address (e.g. `https://<project>.vercel.app/join/<code>`) until a
  custom domain is chosen.

## Design vs spec
1. **AI never edits directly.** The assistant's reply says "Here's a plan:" (never "Done. I added…"),
   and shows the proposed tasks with **Keep** and **Undo** buttons on phone AND desktop.
2. **Invite links use a random code**, e.g. `/join/k7m2q9xd4p`, never the user's name.
3. **The design wins** on colours, tints and small shadows. The extra colours are listed in DESIGN_SPEC.
4. **Hidden for now:** "Connect Google or Apple Calendar" (Profile) and "Connect calendar" (empty Calendar).
   **Build:** task search (desktop), "Add buffer between tasks", "+15 min", "Snooze 15 min",
   "Quick start" chips, "Take a 5 min break", streak and weekly-summary notifications.
5. **Who sees what:** Settings → "Friends can see" is your default for all partners. Each partner can
   be changed on their own (Friend's week → "…" menu). A task marked private is never shown to anyone.
   Accept invite sets the level for that one partner.
6. **Welcome comes after sign-up**: new account → Welcome (3 steps) → Home. Signed-out visitors
   land on Sign in. The Welcome "Skip" and "I already have an account" links: Skip goes to Home;
   the second link is removed, because the user is already signed in *(default)*.
7. **Sizes and contrast follow the design**, even where a button is under 44px or grey text is
   under 4.5:1 contrast.

## Missing screens
- Desktop layout ("Mix"): Add task = centred dialog; Task details = panel sliding in from the right;
  Notifications, Settings, Task colours = normal pages beside the sidebar; Friend's week = the right
  side of DesktopFriends (already designed); Focus timer = full screen.
  Extra designs: `design/Desktop*.html` (static, open them in a browser).
- **Focus timer length = the task's length.** If the task has already started, the timer starts at
  the time left (end − now). +5 adds five minutes.

## Feature details *(defaults)*
- **+15 min** (Happening now): moves this task's end 15 minutes later (one occurrence only for repeats).
- **Snooze 15 min**: the reminder comes back 15 minutes later.
- **Quick start chips** add a task of the default length today, at the next free time. Chip → category
  (by the colours in the design): Morning routine → Personal, Study block → Research, Gym → Health,
  Class → Classes, Read → Study, Plan tomorrow → Work. Tapping again removes it.
- **Add buffer between tasks**: when on, the AI and Quick start leave 10 minutes free after any task
  longer than one hour.
- **Take a 5 min break**: a 5-minute break countdown on the same ring screen, then the focus timer
  continues with the remaining time.
- **Streak notification** at 3, 5, 7, 14, 21 and 30 days, then every 30 days. **Weekly summary** on
  Sunday at 6 PM in the user's timezone. Both are controlled by notification toggles.
- **Task search** (desktop Home) searches titles and notes. Picking a result opens Task details.

## Repeating tasks
- Repeats are worked out in ONE place: the database (`expand_tasks`). No rrule library.
- Options: does not repeat, every day, weekdays, weekly on chosen days, monthly on the same date,
  plus an optional end date and an "every N weeks" interval.

## Reminders and scheduled jobs
- Run on **Supabase** (pg_cron + an Edge Function), not Vercel cron.

## Free plans
- Free tiers are fine. This is an MVP for a small evaluation. Groq free tier stays the AI provider.

## Sign in (Phase 6, 2026-12-24)
- **Forgot password is built**: an email link, then a "Choose a new password" page in the Sign in style.
- **Email confirmation is off** for now (Supabase's free email sender is slow and limited). Turn it on
  with a proper email service before going live.
- Google sign-in stays in **Testing** mode in Google Cloud (only listed test users) until Phase 16,
  when the app has a live address, privacy page and can be published.

## Tasks and Home (Phase 7, 2026-12-24)
- **Repeats and Notes are set in the Edit sheet**, under the designed fields (Repeats: Never, Every day,
  Weekdays, Weekly on chosen days, Monthly, "every N weeks", optional end date). New task stays as designed.
- **Empty Home** shows when there are no tasks today, and stays until you leave Home, so Quick start chips
  can be tapped on and off.
- **Nothing happening now**: no Now card; Up next shows what is coming.
- **Steps on a repeating task are shared by all its days** (one set of steps per task in the database).
- "This one" can change only the date and time of one day; a new name or colour applies to
  "This and future" or "All".

## Calendar (Phase 8, 2026-12-24)
- **Timezone follows the device.** Times show in the phone's or computer's timezone, and the timezone
  saved in the profile is updated to match each time the app opens, so repeating tasks and reminders
  (worked out by the database) match the clock you see. Travelling: a daily 9 AM task stays at 9 AM local.
  No timezone picker in Settings.
- **Current-time line on desktop only**, as the designs show.
- **Grid hours** start from the working hours in Settings (8 AM – 8 PM by default; desktop Day to 9 PM,
  as designed) and grow to fit any earlier or later task. A task past midnight is drawn up to midnight
  on its first day.
- **Overlapping tasks** sit side by side in their column *(default; the designs show no overlaps)*.
- **Empty calendar** (EmptyCalendar) shows on the phone's Month view when you have no tasks at all.
  A day without tasks keeps "Nothing planned. Enjoy the free time."
- **Desktop "Show categories"** choices are kept while the app is open (not saved to the account).

## Friends (Phase 10, 2026-12-24)
- **Invite links work once and last 7 days.** A new link appears by itself when yours is used or
  about to expire. Codes are 10 random letters and digits without look-alikes, never your name.
- **Shared goal: one per pair, repeating every week.** Either partner sets, edits or deletes it
  ("+ Set a shared goal" where the goal card goes, "Edit" on the card). Each person taps **+1** on
  their own count (**Undo** takes one off); counts start again at 0 each week.
- **Remove partner** is in the Friend's week "…" menu, under "What … sees", with a confirm step.
  Desktop has the same "…" button on the partner's week card. Removing ends it for both people.
- **Busy-only partners** show "4 busy blocks" instead of "2 of 4 done", with no progress bar and no
  finished tasks in Recent activity (whether their tasks are done is not shared).
- **Cheer and nudge**: one of each per partner per day. A cheer is about the last task they finished
  today, a nudge about the one they're in or the next one (only when they share task names).
- **"Friend activity" off** in Settings = no notifications are created for cheers, nudges or new partners.
- **Streak** shows whatever the share level (it is only a number).
- **Recent activity** (desktop) shows cheers and nudges you got, new partners and tasks partners
  finished in the last 7 days. "Added 3 study blocks" is left out (it would show planning).
- **Live updates** use Realtime messages that carry no data, only "something changed"; the app
  then asks the partner functions again, so the privacy rules always apply.
