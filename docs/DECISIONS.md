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

## Notifications (Phase 11, 2026-12-28)
- **Scheduled job**: Supabase pg_cron runs `private.run_notifications()` every minute, then calls the
  `send-push` Edge Function when something is waiting to be pushed. Times are in each user's timezone.
- **Reminders** come at the task's reminder time (10 minutes before by default). If the job was down,
  a reminder is still sent up to 10 minutes late, then skipped. Done or skipped days get none.
- **Snooze 15 min** hides the reminder; 15 minutes later it comes back unread, at the top, and is pushed
  again, with its text updated ("Gym started 5 minutes ago.").
- **Morning summary** at 7 AM (sent up to 7:30 if late): "Good morning. You have 4 tasks today, starting
  with Study block at 9:00 AM." **Skipped on days with nothing planned** *(default)*. Its icon is a grey
  circle with the number of tasks *(default)*.
- **Weekly summary** names the category with the most hours of finished tasks in the last 7 days.
- **Streaks** are checked for people who finished a task in the last 15 minutes (this also keeps
  `best_streak` up to date).
- **Tapping a notification** without buttons marks it read; the weekly summary opens Profile *(default)*.
  The list is newest first (the design's sample order was not by time).
- **Push**: every notification is pushed once (cheers, nudges and new partners too). Tapping a push
  opens the Notifications page *(default)*, where Start and Snooze are.
- **When the app asks to send notifications**: never on first load; after you add a task (asked once
  per device), or when you switch a notification toggle on in Settings. iPhone: only in the app added
  to the Home Screen (iOS 16.4+). Signing out stops pushes to that device.
- The sentence for every notification is written in one place, the database (`payload.text`).

## Planning assistant (Phase 12, 2026-12-29)
- **Model**: Groq retired its Llama chat models for free accounts (August 2026), so Buddy uses
  `gpt-oss-120b`, then `gpt-oss-20b` when the first is at its limit. Each allows 100 requests a day,
  **shared by all users**; one message uses 1 to 3.
- **10 messages a day per person**, starting again at midnight UTC. A message the AI couldn't answer
  doesn't count. "Find free time" is answered in code, without the AI, and never counts.
- The assistant can **add and move** tasks, not delete them. For a repeating task it moves only that day.
- **Every plan is checked in code** (`lib/ai/check.ts`): real future dates, the user's own tasks and
  categories, no overlaps, working hours, and the 10-minute buffer. The user's own words decide the
  exceptions: asking for an overlap, or naming a time ("dinner at 9 PM").
- **Keep** checks the plan again and applies all of it or nothing. **Undo still works after Keep**
  (owner's request), with no time limit: added tasks are removed and moved ones go back. A task you
  changed or finished since is left alone, and the chat says so.
- **Sent to the AI**: your message, the last few messages, category names, working hours, and task names
  and times for the relevant days. Never notes, email, name or partners. **Private tasks are sent as "Busy".**
- **"Let AI learn from my habits"** on: the AI also gets each category's usual start time, worked out in
  code from the last 4 weeks. Off: chat works without it.
  Its hint in Settings reads "Used for suggestions and planning. Never shared with friends." (the design's
  "Never shared" is no longer true, because the AI provider gets that summary).
- **One continuous chat**; the last 50 messages show. An empty chat starts with "Tell me what you need
  to get done and I'll suggest times for it." *(default)*

## Date and time wheels (2026-12-29)
- **Add task "Time" opens a time wheel** (owner's request, from a picture of a phone clock wheel).
  Tapping the field opens hour and minute wheels under it, with **Starts / Ends** tabs, AM / PM and
  a keyboard button that switches to typing "3:00 – 4:00 PM"; a clock button switches back.
- Moving the start keeps the task's length. The wheels loop (59 → 00) and leave the hour alone.
- **"Date" opens a matching wheel**: day, month and year (last year to five years ahead). The field
  still shows "Mon, 14 Dec", and adds the year only when it isn't the obvious one ("Wed, 28 Feb 2029").
  A typed date without a year more than six months back means next year.
- **A repeat's "Ends (optional)" uses the same date wheel.** Empty, it reads "No end date"; opening it
  starts at the task's date, and a "No end date" button in the wheel empties it again. A typed end
  date without a year is on or after the task's date ("1 Dec" means next December). An end date
  before the task's date shows "The end date can't be before the task's date."
- Only one wheel is open at a time. Both are kept small (100px wheels) at the owner's request.
- **Buddy's own colours**, not the picture's lavender: light grey panel, white wheels, black
  selected AM / PM and tab.
- An end before the start shows "The end time must be after the start time."

## Profile (Phase 13, 2026-12-29)
- **Hours** ("time on tasks", categories, "done" bars) = the planned length of finished tasks, the same
  rule as the weekly summary. A task belongs to the day it starts on.
- **"Of plans completed"** = finished tasks ÷ tasks whose time has passed or that are already finished.
- **"+6 on last week"** compares with the **same point** last week (or month, or year), so a Tuesday
  isn't compared with a whole week. No line when nothing was planned then.
- **Phone always shows this week**, without the change, as designed. The black bar is today.
- **Desktop Week / Month / Year** changes the numbers, categories and chart: 7 days, the weeks of the
  month, or 12 months. Suggestions always use the last 4 weeks.
- **Streak** comes from the database's `streak_of`, so you and your partners see the same number.
- **Suggestions are simple rules, worded in code, for everyone. No AI is used**, whether or not "Let AI
  learn from my habits" is on. One shows only when there is enough history and its button has something to do:
  - *Best focus hours*: the 2 hours with the largest share of finished tasks (at least 5 tasks there, 3 at
    other times, and 10 points better).
  - *Keeps slipping*: not done, or moved later, at least 2 times and at least half the time. Today isn't counted.
  - *Runs over*: at least 3 times, by 10 minutes or more on average (made longer that day, or by the focus timer).
  - A one-off task that was moved or made longer leaves no trace, so only "not done" and the timer count for it.
- **Buttons**: "Reschedule …", "Try mornings" (or "Try afternoons" for a morning task) and "Plan more time"
  open the assistant with a plan for the next 7 days, made in code. Nothing moves before **Keep**. A task
  stays on its own day; one that doesn't fit is left alone. They don't count as assistant messages.
- **"Add buffers"** turns on "Add buffer between tasks". That buffer only follows tasks longer than an hour,
  so for shorter ones, or when it is already on, the button is "Plan more time".
- **New accounts** see zeros and one grey line where categories and suggestions will be *(default)*.

## Settings and finishing touches (Phase 14, 2026-12-29)
- **Rows open a sheet** (phone) or centred dialog (desktop), in the app's existing style: the designs draw
  only the rows. Lists save as you pick; name, email, password and working hours have a Save button.
- **"Friends can see" is for new partners only**; the sheet says so. A current partner is changed from their page.
- **Changing the email works straight away**, without a link, while "Confirm email" is off in Supabase. The new
  email is typed twice and the password is checked. **When "Confirm email" is turned on before going live**, the
  app notices by itself and Supabase sends a link instead: nothing changes until it is tapped.
- **Google-only accounts** have no password: their email and password can't be changed in Buddy.
- **Delete account** asks for the password (Google-only: the account's email), checked on the server. It deletes
  every row the person owns. In friends' old notifications their name becomes "Someone".
- **Download my data** is one JSON file. Left out: partners' names, ids and tasks (so also the text of cheers,
  nudges and "accepted your invite"), push keys, and internal counters (AI messages per day, reminders sent).
- **Private switch** (added 2026-12-30, owner's request; not in the designs): in the Edit sheet, under Notes. Friends
  never see a private task. For a repeating task it is saved for "This and future" or "All", not for one day.
- **Loading** shows grey shapes. **Couldn't load** says so with "Try again", and never looks like an empty
  planner, no partners or a free day. **No notifications**: "You're all caught up".
- Crashes and wrong addresses have Buddy-style pages with a way back to Home.

## Phase 15: quality pass (2026-12-30)
- Buttons and text colours still look exactly like the designs. Small controls have an invisible
  tappable area of about 44px (the `tap` class in `app/globals.css`), where there is room.
- Low contrast in the designs' light grey and pink text is left as it is, so the automatic
  accessibility test (`e2e/quality.spec.ts`) skips the contrast rule.
- Invite codes are only made by the database, never by the browser.
- Push addresses must be `https` with a normal host name.

## Remembered planner (2026-12-30)
- To open faster, your own tasks (with notes and steps), categories and settings are kept on the device
  (`lib/data/saved-planner.ts`), shown at once, then replaced by the real ones from the database.
- Never kept: partners' plans, notifications, the assistant chat.
- Removed on sign-out, on deleting the account, when a page opens with nobody signed in, and for any
  other account. Not used when older than 14 days or after the timezone changes.
- If the real planner can't be loaded, the remembered one stays on screen with the error message.

## Loading less code at the start (2026-12-30)
- In the browser, `next.config.ts` (resolveAlias) swaps parts of the Supabase library for the small files in
  `lib/data/supabase/light`: file storage and Edge Functions (not used there), and live updates, which are
  downloaded after the tasks show. To use storage or functions in the browser, remove its line first.
- The Add task form, the assistant chat and the desktop pages are separate downloads
  (`components/screens/later.tsx`). Only the layout for the screen's size is built.
- Sign in and Welcome read the address on the server, so they show before their code has run.

## Live site and your other devices (2026-12-31)
- Live address: https://buddy-accountability.vercel.app (Vercel, Dublin, next to the database).
- **Coming back to the app** (or back online) loads everything again quietly. A failure there shows no message.
- **While the app is open**, task and category changes from your other devices show by themselves: the
  database sends a signal with no task details on your private channel. Settings changes don't signal (each device saves its
  timezone there, so two devices could wake each other forever); they show when you come back to the app.
