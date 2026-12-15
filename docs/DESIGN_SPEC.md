# Design spec

## Tokens
| Token | Value |
|---|---|
| Font | Poppins 400 / 500 / 600 (Google Fonts) |
| Background | `#FFFFFF` |
| Text primary / secondary / muted | `#111111` / `#4A4A4A` / `#6B6B6B` (icons & inactive tabs `#8A8A8F`) |
| Surface (cards, inputs bg) | `#F6F6F8`, list rows `#FAFAFB`, chips/pills `#F2F2F4` |
| Borders | `#EFEFF2` (dividers), `#E6E6EA` (outlined buttons, inputs) |
| Primary button | bg `#111111`, text `#FFFFFF` |
| Danger | text `#B0213A`, bg `#FDECEE` |
| Current-time line | `#E5484D` |
| Radii | 10–12 (small buttons), 14–16 (buttons, inputs, rows), 18–24 (cards, sheets) |
| Type scale | 11 / 12 / 13 / 14 / 15 / 16–18 (section titles) / 20–22 (screen titles) / 26–30 (page titles) |
| Spacing | 4-px grid; screen padding 20px mobile, 32–36px desktop; section gap 22–26px |

### Task colours
Default categories (users can change each colour to any of the 12 palette colours):
Research `#4F7CFF`, Classes `#FF8A3D`, Study `#E0A100`, Health `#22B07D`, Work `#A66CFF`, Personal `#FF5C7A`.
Palette: `#4F7CFF #2BB3C0 #22B07D #8BC34A #E0A100 #FF8A3D #FF5C7A #E84393 #A66CFF #6C5CE7 #8D6E63 #5F6368`.
Tints: the category colour plus an alpha suffix. Use the exact suffix each design uses: `22` (task blocks,
AI chips, colour preview), `1A` (Now card, Task details header, timer pill), `1C` (partner task rows),
`1F` (Quick start chips, suggestion icons), `2E` (avatars, notification icons), `33` (empty Home bars),
`14` (desktop suggestion cards). Text on tints is always `#111111`.

### Extra colours (taken from the designs: the design wins)
| Use | Value |
|---|---|
| Accent text ("Happening now" label, "See their full week" link) | `#2A4FCC` |
| Sign out text (Profile) | `#C2283F` |
| Positive trend ("+6 on last week") | `#16794F` |
| "Busy" dot for busy-only partners | `#B8B8BE` |
| Unread dot on bell | `#FF5C7A`; unread dot on a notification `#4F7CFF` |
| Toggle off track, inactive Welcome dots | `#D9D9DE` |
| Unchecked checkbox ring, dashed avatar | `#C4C4CA`; dashed "Add" buttons `#D2D2D8` |
| Assistant chat bubble (phone) | `#F4F4F6` |
| Progress tracks, grid lines | `#F0F0F3`, `#E2E2E6`, `#ECECEF`, `#F3F3F5`, `#E9E9EC`; sheet handle `#E2E2E6` |
| Sheet / dialog backdrop | `rgba(17,17,17,0.32)` |

Small shadows used in the designs (allowed): selected segment `0 1px 3px rgba(0,0,0,0.08)`, toggle knob
`0 1px 2px rgba(0,0,0,0.2)`, white rings around avatars and selected swatches (`0 0 0 3px #FFF, 0 0 0 5px <colour>`).

## Layout
- Mobile (< 1024px): bottom tab bar (Home, Calendar, Friends, Profile), 76px tall.
- Desktop (≥ 1024px): left sidebar (logo "Buddy", New task, nav, categories); Home adds a right AI panel.
- Desktop pop-ups ("Mix"): Add task = centred dialog (520px wide); Task details = right-side panel (440px)
  over the current page; Notifications, Settings, Task colours = pages beside the sidebar;
  Friend's week = right side of DesktopFriends; Focus timer = full screen without the sidebar.
- Phone design frame: 390 × 844. Desktop frame: 1440 × 900.

## Components to build (components/ui)
Button (primary / outline / soft / danger), IconButton (round 36–44px), SegmentedControl,
Toggle (48×28), Checkbox (round for tasks, rounded-square for steps), ColorSwatch picker,
Chip / CategoryPill, Avatar (initial on tint), ProgressBar, TaskRow, NowCard, BottomSheet,
FullScreenModal, ChatBubble (assistant grey, user black), BottomTabBar, Sidebar, StatTile,
EmptyState, SettingsRow, MonthGrid, WeekGrid, DayTimeline, YearGrid, TimerRing.

## Screens → design files
| Screen | File | Notes |
|---|---|---|
| Home | Main | Now card, Add task (bottom sheet with colour picker), Plan with AI (full-screen chat), Up next |
| Calendar | Calendar, CalendarYear/Month/Week/Day | Segmented Year/Month/Week/Day; tap month → month; tap date → that day; prev/next/Today |
| Friends | Friends | Invite link + copy/share; expandable partner rows; nudge / cheer |
| Profile | Profile | Stats, time by category, daily focus chart, suggestions, links to Task colours & Settings. **Hide** the "Connect Google or Apple Calendar" row |
| Welcome | Welcome | 3 onboarding steps, shown once **after** sign-up |
| Sign in / up | SignIn | Email + password and Google only. **Leave out the Apple button** (not at launch). New accounts go to Welcome next. |
| Accept invite | AcceptInvite | Invitee chooses "Task names" or "Busy or free only" |
| Settings | Settings | Account, planning, notifications, privacy & AI toggles, delete account |
| Task details | TaskDetail | Steps checklist, notes, Start focus, Mark as done, Delete |
| Task colours | TaskColours | Category list, 12-colour palette, new category |
| Notifications | Notifications | Today / Earlier, inline actions, mark all read |
| Friend's week | FriendDetail | 7-day strip, day tasks, shared goal |
| Empty states | EmptyHome, EmptyCalendar, EmptyFriends | First-run versions. **Hide** "Connect calendar" on EmptyCalendar (Add a task goes full width) |
| Focus timer | FocusTimer | Ring countdown, pause/resume, +5, End, completion screen |
| Desktop | DesktopHome, DesktopCalendar, DesktopFriends, DesktopProfile | Sidebar layout; calendar category filters |
| Desktop (extra, static `.html`) | DesktopAddTask, DesktopTaskDetail, DesktopFocusTimer, DesktopNotifications, DesktopSettings, DesktopTaskColours, DesktopCalendarYear, DesktopCalendarMonth, DesktopCalendarDay | Drawn after Phase 1 in the same style. See docs/DECISIONS.md |

## Behaviours
- **Happening now** = the task whose start ≤ now < end. Progress = elapsed / duration. If none, show the next task or the empty state.
- **Up next** = the rest of today's tasks after now, in time order.
- **Month dots**: up to 3 distinct category colours per day.
- **Week/Day grids**: block top = (start − first hour) × hour height; height = duration × hour height.
- **Streak** = consecutive days with ≥ 1 completed task.
- **AI changes are proposals.** The assistant never edits the calendar directly; it returns proposed changes that the user keeps or undoes. Wording: "Here's a plan:" (never "Done. I added…"). Keep / Undo buttons appear under every proposal, on phone and desktop. The "Undo changes" chip undoes the last kept proposal.
- **Focus timer** starts at the task's length, or at the time left if the task has already started. +5 adds 5 minutes. "Take a 5 min break" runs a 5-minute break, then continues the focus timer.
- **+15 min** moves the current task's end 15 minutes later. **Snooze 15 min** re-sends the reminder 15 minutes later.
- **Buffer**: with "Add buffer between tasks" on, the AI and Quick start leave 10 minutes free after tasks longer than an hour.
- **Quick start** chips (EmptyHome) add a task of the default length at the next free time today (mapping in docs/DECISIONS.md).
- **Invite links** are `/join/<code>`: a random 10-character code (letters and digits, no look-alikes such as 0/O, 1/l). Never the user's name.

## Repeating tasks
- A repeating task is ONE row in `tasks` holding the pattern. It is turned into real dates in ONE place:
  the Postgres function `expand_tasks(owner uuid, from_ts timestamptz, to_ts timestamptz)`. It returns one row
  per occurrence (task_id, occurrence_date, start_at, end_at, status) with `task_exceptions` already applied
  (moved, done or skipped).
- The app gets ALL calendar data through `expand_tasks`, and `get_partner_day/week` call it too, so you and
  your partners always see the same dates.
- Patterns: none, daily, weekdays, weekly on chosen days, monthly on the same date; `repeat_interval`
  (every N days/weeks/months) and an optional `repeat_until` date. Dates are worked out in the owner's timezone
  so a 9 AM task stays at 9 AM across clock changes.
- "Mark as done", "+15 min", edit or delete on one occurrence writes a `task_exceptions` row. Edit or delete
  asks "This one / This and future / All". Ending a series = setting `repeat_until`.

## Privacy (important)
- Each partner chooses a share level: `full` (task names) or `busy` (only busy/free blocks).
  Order of rules: `profiles.share_level` is the default for new partners (Settings → "Friends can see");
  `partnership_settings.share_level` is the level for one partner (set on Accept invite or from the
  Friend's week "…" menu); a task with `is_private` is never shown, whatever the level.
  Task details shows the result as "Friends see: Name / Busy / Nothing".
- Partners never query `tasks` directly. They call security-definer functions
  (`get_partner_day(partner_id, date)`, `get_partner_week(...)`) that check the partnership
  and replace titles with "Busy" when the share level is `busy`.
- Tasks marked private are never returned to partners.
- "Let AI learn from my habits" off = analytics and suggestions use no AI calls.

## Data model (Supabase / Postgres)
All ids are uuid, all times `timestamptz` (UTC). Every table: RLS on, owner-only by default.

- **profiles** — id (= auth user id), name, email, avatar_url, avatar_color (one of the 12 palette colours; the colour partners see you in), location (text, nullable, e.g. "Lagos"), timezone, week_start (mon/sun), work_start, work_end, default_task_minutes, auto_buffer (bool, default false), share_level (`full`|`busy`, the default for new partners), ai_learning (bool), notification prefs (reminders, morning_summary, friend_activity, weekly_summary, streak_alerts), best_streak (int), onboarded_at (null until Welcome is finished), created_at ("Member since")
- **categories** — id, user_id, name, color, position. Six defaults created on sign-up.
- **tasks** — id, user_id, category_id, title, notes, start_at, end_at (of the first occurrence), repeat_freq (`none`|`daily`|`weekdays`|`weekly`|`monthly`), repeat_interval (int, default 1), repeat_days (smallint[], 1 = Mon … 7 = Sun, for weekly), repeat_until (date, nullable), reminder_minutes, is_private, status (`todo`|`done`, for non-repeating tasks), completed_at, created_at
- **task_exceptions** — task_id, occurrence_date, status (`todo`|`done`|`skipped`), completed_at, moved_start / moved_end (for editing, completing or deleting one occurrence of a repeating task)
- **task_steps** — id, task_id, label, done, position
- **focus_sessions** — id, user_id, task_id, occurrence_date, kind (`focus`|`break`), started_at, paused_at, ended_at, planned_seconds, focused_seconds
- **invites** — code (random 10 characters, unique), inviter_id, created_at, expires_at, accepted_by, accepted_at
- **partnerships** — id, user_a, user_b, created_at; **partnership_settings** — partnership_id, user_id, share_level
- **reactions** — id, from_user, to_user, kind (`cheer`|`nudge`), task_id, created_at
- **shared_goals** — id, partnership_id, title, target_count, week_start; **goal_progress** — goal_id, user_id, count
- **notifications** — id, user_id, type (`reminder`|`ai_tip`|`cheer`|`nudge`|`partner_joined`|`streak`|`weekly_summary`), payload jsonb, read_at, snoozed_until, acted_at, created_at
- **reminder_log** — task_id, occurrence_date, kind (`reminder`|`morning_summary`|`weekly_summary`), sent_at (so the scheduled job never sends the same thing twice)
- **push_subscriptions** — id, user_id, endpoint, keys jsonb
- **ai_conversations** / **ai_messages** — id, user_id, role, content, created_at
- **ai_proposals** — id, user_id, message_id, changes jsonb, status (`pending`|`kept`|`undone`)
