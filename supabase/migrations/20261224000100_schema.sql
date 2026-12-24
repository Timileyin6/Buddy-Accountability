-- Buddy: tables and Row Level Security.
-- All times are timestamptz (UTC). Every table has RLS on and is owner-only unless a policy
-- below says otherwise. Partners never read another person's tasks directly: they go through
-- the get_partner_* functions (next migration).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Functions the API must not expose live in this schema.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- True when tz is a timezone name Postgres knows, such as 'Africa/Lagos'.
create function public.is_valid_timezone(tz text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  perform now() at time zone tz;
  return true;
exception when others then
  return false;
end;
$$;

-- The 12 palette colours from DESIGN_SPEC.
create function public.is_palette_color(c text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select c = any (array[
    '#4F7CFF', '#2BB3C0', '#22B07D', '#8BC34A', '#E0A100', '#FF8A3D',
    '#FF5C7A', '#E84393', '#A66CFF', '#6C5CE7', '#8D6E63', '#5F6368'
  ]);
$$;

-- ---------------------------------------------------------------------------
-- profiles (one per auth user, created by the sign-up trigger)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text,
  avatar_url text,
  avatar_color text not null default '#4F7CFF' check (public.is_palette_color(avatar_color)),
  location text,
  timezone text not null default 'UTC' check (public.is_valid_timezone(timezone)),
  week_start text not null default 'mon' check (week_start in ('mon', 'sun')),
  work_start time not null default '08:00',
  work_end time not null default '20:00',
  default_task_minutes int not null default 60 check (default_task_minutes between 5 and 720),
  default_reminder_minutes int not null default 10 check (default_reminder_minutes between 0 and 1440),
  auto_buffer boolean not null default false,
  -- What new partners see of me by default ('full' = task names, 'busy' = busy/free only)
  share_level text not null default 'full' check (share_level in ('full', 'busy')),
  ai_learning boolean not null default true,
  notify_reminders boolean not null default true,
  notify_morning_summary boolean not null default true,
  notify_friend_activity boolean not null default true,
  notify_weekly_summary boolean not null default true,
  notify_streak_alerts boolean not null default true,
  best_streak int not null default 0,
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  check (work_end > work_start)
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Users may only change their own settings, not id, email, best_streak or created_at.
-- (Email changes go through Supabase Auth; best_streak is kept by the server.)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (
  name, avatar_url, avatar_color, location, timezone, week_start, work_start, work_end,
  default_task_minutes, default_reminder_minutes, auto_buffer, share_level, ai_learning,
  notify_reminders, notify_morning_summary, notify_friend_activity, notify_weekly_summary,
  notify_streak_alerts, onboarded_at
) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 40),
  color text not null check (public.is_palette_color(color)),
  position int not null default 0,
  created_at timestamptz not null default now(),
  -- lets tasks check that their category belongs to the same user
  unique (id, user_id)
);
create index categories_user_idx on public.categories (user_id, position);

alter table public.categories enable row level security;
create policy "categories: owner" on public.categories
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- tasks (a repeating task is ONE row holding the pattern; see expand_tasks)
-- ---------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid,
  title text not null check (length(trim(title)) between 1 and 200),
  notes text not null default '',
  start_at timestamptz not null,           -- of the first occurrence
  end_at timestamptz not null,
  repeat_freq text not null default 'none'
    check (repeat_freq in ('none', 'daily', 'weekdays', 'weekly', 'monthly')),
  repeat_interval int not null default 1 check (repeat_interval between 1 and 365),
  repeat_days smallint[] check (repeat_days <@ array[1,2,3,4,5,6,7]::smallint[]), -- 1 = Mon … 7 = Sun
  repeat_until date,                        -- last date, in the owner's timezone
  reminder_minutes int check (reminder_minutes between 0 and 1440),
  is_private boolean not null default false,
  status text not null default 'todo' check (status in ('todo', 'done')), -- non-repeating tasks
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check (end_at > start_at),
  check (end_at - start_at <= interval '7 days'),
  check (repeat_freq <> 'weekly' or cardinality(repeat_days) >= 1),
  -- the category must be one of the same user's categories; deleting it leaves the task uncategorised
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id)
);
create index tasks_user_start_idx on public.tasks (user_id, start_at);

alter table public.tasks enable row level security;
create policy "tasks: owner" on public.tasks
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- True when the signed-in user owns the task. Used by the child tables' policies.
create function private.owns_task(t uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.tasks where id = t and user_id = (select auth.uid()));
$$;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on function private.owns_task(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- task_exceptions (one occurrence of a repeating task: done, skipped or moved)
-- ---------------------------------------------------------------------------
create table public.task_exceptions (
  task_id uuid not null references public.tasks (id) on delete cascade,
  occurrence_date date not null,            -- the date it was planned for, owner's timezone
  status text not null default 'todo' check (status in ('todo', 'done', 'skipped')),
  completed_at timestamptz,
  moved_start timestamptz,
  moved_end timestamptz,
  primary key (task_id, occurrence_date),
  check ((moved_start is null) = (moved_end is null)),
  check (moved_end > moved_start)
);

alter table public.task_exceptions enable row level security;
create policy "task_exceptions: task owner" on public.task_exceptions
  for all to authenticated
  using (private.owns_task(task_id)) with check (private.owns_task(task_id));

-- ---------------------------------------------------------------------------
-- task_steps
-- ---------------------------------------------------------------------------
create table public.task_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  label text not null check (length(trim(label)) between 1 and 200),
  done boolean not null default false,
  position int not null default 0
);
create index task_steps_task_idx on public.task_steps (task_id, position);

alter table public.task_steps enable row level security;
create policy "task_steps: task owner" on public.task_steps
  for all to authenticated
  using (private.owns_task(task_id)) with check (private.owns_task(task_id));

-- ---------------------------------------------------------------------------
-- focus_sessions
-- ---------------------------------------------------------------------------
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  occurrence_date date,
  kind text not null default 'focus' check (kind in ('focus', 'break')),
  started_at timestamptz not null default now(),
  paused_at timestamptz,
  ended_at timestamptz,
  planned_seconds int not null check (planned_seconds > 0),
  focused_seconds int not null default 0 check (focused_seconds >= 0)
);
create index focus_sessions_user_idx on public.focus_sessions (user_id, started_at);

alter table public.focus_sessions enable row level security;
create policy "focus_sessions: owner" on public.focus_sessions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (task_id is null or private.owns_task(task_id)));

-- ---------------------------------------------------------------------------
-- partners: invites, partnerships, partnership_settings
-- ---------------------------------------------------------------------------
create table public.invites (
  -- 10 characters from letters and digits without look-alikes (no 0 o 1 l i)
  code text primary key check (code ~ '^[a-hjkmnp-z2-9]{10}$'),
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references public.profiles (id) on delete set null,
  accepted_at timestamptz
);
create index invites_inviter_idx on public.invites (inviter_id);

alter table public.invites enable row level security;
-- Inviters manage their own links. Accepting a link happens in a server function (Phase 10).
create policy "invites: read own" on public.invites
  for select to authenticated using (inviter_id = (select auth.uid()));
create policy "invites: create own" on public.invites
  for insert to authenticated
  with check (inviter_id = (select auth.uid()) and accepted_by is null and accepted_at is null);
create policy "invites: delete own" on public.invites
  for delete to authenticated using (inviter_id = (select auth.uid()));

create table public.partnerships (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_a < user_b),                  -- one row per pair, smaller id first
  unique (user_a, user_b)
);
create index partnerships_user_b_idx on public.partnerships (user_b);

alter table public.partnerships enable row level security;
-- Members can see and remove the partnership. Creating one happens when an invite is accepted.
create policy "partnerships: members read" on public.partnerships
  for select to authenticated using ((select auth.uid()) in (user_a, user_b));
create policy "partnerships: members remove" on public.partnerships
  for delete to authenticated using ((select auth.uid()) in (user_a, user_b));

-- True when the signed-in user is in this partnership.
create function private.is_member(p uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.partnerships
    where id = p and (select auth.uid()) in (user_a, user_b)
  );
$$;
revoke execute on function private.is_member(uuid) from public, anon;
grant execute on function private.is_member(uuid) to authenticated;

-- share_level here is what user_id lets the OTHER person in the partnership see.
create table public.partnership_settings (
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  share_level text not null check (share_level in ('full', 'busy')),
  primary key (partnership_id, user_id)
);

alter table public.partnership_settings enable row level security;
create policy "partnership_settings: members read" on public.partnership_settings
  for select to authenticated using (private.is_member(partnership_id));
create policy "partnership_settings: change own" on public.partnership_settings
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "partnership_settings: add own" on public.partnership_settings
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_member(partnership_id));

-- True when the signed-in user and `other` are partners.
create function private.is_partner(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.partnerships
    where user_a = least((select auth.uid()), other) and user_b = greatest((select auth.uid()), other)
  );
$$;
revoke execute on function private.is_partner(uuid) from public, anon;
grant execute on function private.is_partner(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- reactions, shared goals
-- ---------------------------------------------------------------------------
create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('cheer', 'nudge')),
  task_id uuid references public.tasks (id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);
create index reactions_to_idx on public.reactions (to_user, created_at desc);

alter table public.reactions enable row level security;
create policy "reactions: sender or receiver reads" on public.reactions
  for select to authenticated using ((select auth.uid()) in (from_user, to_user));
create policy "reactions: send to a partner" on public.reactions
  for insert to authenticated
  with check (from_user = (select auth.uid()) and private.is_partner(to_user));

create table public.shared_goals (
  id uuid primary key default gen_random_uuid(),
  partnership_id uuid not null references public.partnerships (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  target_count int not null check (target_count between 1 and 100),
  week_start date not null,
  created_at timestamptz not null default now()
);
create index shared_goals_partnership_idx on public.shared_goals (partnership_id, week_start);

alter table public.shared_goals enable row level security;
create policy "shared_goals: members" on public.shared_goals
  for all to authenticated
  using (private.is_member(partnership_id)) with check (private.is_member(partnership_id));

create table public.goal_progress (
  goal_id uuid not null references public.shared_goals (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  count int not null default 0 check (count >= 0),
  primary key (goal_id, user_id)
);

-- True when the signed-in user is in the goal's partnership.
create function private.can_see_goal(g uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shared_goals sg
    join public.partnerships p on p.id = sg.partnership_id
    where sg.id = g and (select auth.uid()) in (p.user_a, p.user_b)
  );
$$;
revoke execute on function private.can_see_goal(uuid) from public, anon;
grant execute on function private.can_see_goal(uuid) to authenticated;

alter table public.goal_progress enable row level security;
create policy "goal_progress: members read" on public.goal_progress
  for select to authenticated using (private.can_see_goal(goal_id));
create policy "goal_progress: add own" on public.goal_progress
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_goal(goal_id));
create policy "goal_progress: change own" on public.goal_progress
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- notifications, reminder_log, push_subscriptions
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in
    ('reminder', 'ai_tip', 'cheer', 'nudge', 'partner_joined', 'streak', 'weekly_summary')),
  payload jsonb not null default '{}',
  read_at timestamptz,
  snoozed_until timestamptz,
  acted_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
-- People read, mark and delete their own. New notifications are made by server code and functions.
create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: update own" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications: delete own" on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert on public.notifications from anon, authenticated;
revoke update on public.notifications from anon, authenticated;
grant update (read_at, snoozed_until, acted_at) on public.notifications to authenticated;

-- Used only by the scheduled job (server), so nothing is sent twice. No policies = no app access.
create table public.reminder_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade, -- null for summaries
  occurrence_date date not null,
  kind text not null check (kind in ('reminder', 'morning_summary', 'weekly_summary')),
  sent_at timestamptz not null default now(),
  unique nulls not distinct (user_id, task_id, occurrence_date, kind)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  keys jsonb not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "push_subscriptions: owner" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- AI assistant
-- ---------------------------------------------------------------------------
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);
create index ai_conversations_user_idx on public.ai_conversations (user_id, created_at desc);

alter table public.ai_conversations enable row level security;
create policy "ai_conversations: owner" on public.ai_conversations
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null,
  created_at timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);

alter table public.ai_messages enable row level security;
-- The app reads chat history. Messages are written by the server route (Phase 12).
create policy "ai_messages: read own" on public.ai_messages
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ai_messages: delete own" on public.ai_messages
  for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.ai_messages from anon, authenticated;

create table public.ai_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid references public.ai_messages (id) on delete cascade,
  changes jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'kept', 'undone')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index ai_proposals_user_idx on public.ai_proposals (user_id, created_at desc);

alter table public.ai_proposals enable row level security;
-- Proposals are written by the server after checking them. The app only reads them;
-- Keep / Undo go through the server too, so a proposal can't be changed before it is applied.
create policy "ai_proposals: read own" on public.ai_proposals
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.ai_proposals from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Signed-out visitors (anon) get no table access at all.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
