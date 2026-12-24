-- Buddy: partner features (Phase 10).
--
-- Partners never read each other's profiles, tasks or settings directly. Everything here is a
-- security-definer function that first checks the two people are partners, and that applies
-- the privacy rules (DESIGN_SPEC → Privacy):
--   * a task with is_private is never shown, whatever the share level
--   * share level 'busy' shows only busy/free: no names, categories, ids or done/not done
--   * the level is partnership_settings (per partner), else the profile default
--
-- Live updates use Supabase Realtime broadcast on private channels. Messages carry NO data,
-- only "something changed"; the app then asks the functions below again, so the rules above
-- always apply:
--   user:<id>     only that user: partners, share levels, goals or notifications changed
--   partner:<id>  that user's partners: their tasks changed

-- ---------------------------------------------------------------------------
-- Small helpers (not callable from the app)
-- ---------------------------------------------------------------------------

-- A user's timezone ('UTC' if unknown).
create function private.tz_of(u uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select timezone from public.profiles where id = u), 'UTC');
$$;

-- Today's date where the user is.
create function private.local_today(u uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone private.tz_of(u))::date;
$$;

-- The first day of the user's current week, using their week start setting (Mon or Sun).
create function private.local_week_start(u uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when coalesce((select week_start from public.profiles where id = u), 'mon') = 'sun'
      then d - extract(dow from d)::int            -- dow: 0 = Sun
    else d - (extract(isodow from d)::int - 1)     -- isodow: 1 = Mon
  end
  from (select private.local_today(u) as d) x;
$$;

-- The partnership between the signed-in user and `other`, or null.
create function private.partnership_with(other uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.partnerships
  where user_a = least((select auth.uid()), other)
    and user_b = greatest((select auth.uid()), other)
    and (select auth.uid()) <> other;
$$;

-- What `owner` lets `viewer` see: their setting for this partnership, else their default.
-- Only meaningful when the two are partners (callers check that first).
create function private.share_level(owner uuid, viewer uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.share_level
       from public.partnerships p
       join public.partnership_settings s on s.partnership_id = p.id and s.user_id = owner
      where p.user_a = least(owner, viewer) and p.user_b = greatest(owner, viewer)),
    (select pr.share_level from public.profiles pr where pr.id = owner),
    'busy'
  );
$$;

-- Days in a row, up to today, with at least one completed task (DESIGN_SPEC → Streak).
-- A day with nothing done yet today doesn't break it: counting starts from yesterday then.
create function private.streak_of(u uuid)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz text := private.tz_of(u);
  today date := private.local_today(u);
  done_days date[];
  d date;
  n int := 0;
begin
  select coalesce(array_agg(distinct x.occurrence_date), '{}')
    into done_days
    from public.expand_tasks(
      u,
      ((today - 400)::timestamp at time zone tz),
      ((today + 1)::timestamp at time zone tz)
    ) x
   where x.status = 'done' and x.occurrence_date <= today;

  d := case when today = any (done_days) then today else today - 1 end;
  while d = any (done_days) loop
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end;
$$;

-- Sends a "something changed" broadcast. Never fails the change that triggered it.
create function private.signal(topic text, event text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform realtime.send('{}'::jsonb, event, topic, true);
exception when others then
  null;
end;
$$;

-- Creates a notification for `u` about partner activity, unless they turned
-- "Friend activity" off in Settings.
create function private.notify_friend_activity(u uuid, kind text, payload jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, payload)
  select u, kind, payload
  from public.profiles
  where id = u and notify_friend_activity;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
-- The RLS helpers from the first migration stay usable by policies.
grant execute on function private.owns_task(uuid), private.is_member(uuid),
  private.is_partner(uuid), private.can_see_goal(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Invites
-- ---------------------------------------------------------------------------

-- A random 10-character code from 31 letters and digits without look-alikes (no 0 o 1 l i).
-- Uses secure random bytes; bytes ≥ 248 are skipped so every character is equally likely.
create function private.new_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  code text := '';
  bytes bytea;
  b int;
begin
  while length(code) < 10 loop
    bytes := extensions.gen_random_bytes(16);
    for i in 0 .. 15 loop
      b := get_byte(bytes, i);
      if b < 248 and length(code) < 10 then
        code := code || substr(alphabet, (b % 31) + 1, 1);
      end if;
    end loop;
  end loop;
  return code;
end;
$$;
revoke execute on function private.new_invite_code() from public, anon, authenticated;

-- Your invite link's code. Reuses your newest unused code with more than a day left,
-- otherwise makes a new one (codes work once and last 7 days).
create function public.get_my_invite()
returns table (code text, expires_at timestamptz)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;

  return query
    select i.code, i.expires_at from public.invites i
    where i.inviter_id = me and i.accepted_by is null and i.expires_at > now() + interval '1 day'
    order by i.created_at desc
    limit 1;
  if found then
    return;
  end if;

  -- Old unused codes are no longer shown anywhere, so they are cleared away.
  delete from public.invites i where i.inviter_id = me and i.accepted_by is null;

  for attempt in 1 .. 5 loop
    begin
      return query
        insert into public.invites as i (code, inviter_id)
        values (private.new_invite_code(), me)
        returning i.code, i.expires_at;
      return;
    exception when unique_violation then
      null; -- the same code already exists (very unlikely): try another
    end;
  end loop;
  raise exception 'invite_failed';
end;
$$;

-- What the Accept invite screen shows for a code.
--   state: ok | missing | expired | used | own | partners
-- The inviter's name and colour are only returned for a code that exists.
create function public.get_invite(invite_code text)
returns table (state text, inviter_id uuid, inviter_name text, inviter_color text)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  inv as (
    select i.*, p.name, p.avatar_color
    from public.invites i
    join public.profiles p on p.id = i.inviter_id
    where i.code = lower(trim(invite_code))
  )
  select
    case
      when me.id is null then 'missing'
      when inv.code is null then 'missing'
      when inv.inviter_id = me.id then 'own'
      when exists (
        select 1 from public.partnerships p
        where p.user_a = least(me.id, inv.inviter_id) and p.user_b = greatest(me.id, inv.inviter_id)
      ) then 'partners'
      when inv.accepted_by is not null then 'used'
      when inv.expires_at <= now() then 'expired'
      else 'ok'
    end,
    case when me.id is not null then inv.inviter_id end,
    case when me.id is not null then inv.name end,
    case when me.id is not null then inv.avatar_color end
  from me left join inv on true;
$$;

-- Accepts an invite: creates the partnership, saves what the invitee lets the inviter see
-- (`share`, chosen on Accept invite), and the inviter's level (their Settings default).
-- Returns the inviter's id. Errors: invite_missing, invite_own, already_partners,
-- invite_used, invite_expired.
create function public.accept_invite(invite_code text, share text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  inv public.invites;
  pid uuid;
  my_name text;
  my_color text;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  if share not in ('full', 'busy') then
    raise exception 'bad_share_level';
  end if;

  -- Locked, so two people tapping the same link at once can't both use it.
  select * into inv from public.invites where code = lower(trim(invite_code)) for update;
  if not found then raise exception 'invite_missing'; end if;
  if inv.inviter_id = me then raise exception 'invite_own'; end if;
  if exists (
    select 1 from public.partnerships
    where user_a = least(me, inv.inviter_id) and user_b = greatest(me, inv.inviter_id)
  ) then
    raise exception 'already_partners';
  end if;
  if inv.accepted_by is not null then raise exception 'invite_used'; end if;
  if inv.expires_at <= now() then raise exception 'invite_expired'; end if;

  insert into public.partnerships (user_a, user_b)
  values (least(me, inv.inviter_id), greatest(me, inv.inviter_id))
  returning id into pid;

  insert into public.partnership_settings (partnership_id, user_id, share_level)
  values
    (pid, me, share),
    (pid, inv.inviter_id, (select share_level from public.profiles where id = inv.inviter_id));

  update public.invites set accepted_by = me, accepted_at = now() where code = inv.code;

  select name, avatar_color into my_name, my_color from public.profiles where id = me;
  perform private.notify_friend_activity(
    inv.inviter_id, 'partner_joined',
    jsonb_build_object('partner_id', me, 'partner_name', my_name, 'partner_color', my_color)
  );
  return inv.inviter_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Shared goals: one per pair, repeating every week. Each person's count is for their own
-- current week, so it starts again at 0 each week.
-- ---------------------------------------------------------------------------
alter table public.shared_goals add constraint shared_goals_one_per_pair unique (partnership_id);

alter table public.goal_progress drop constraint goal_progress_pkey;
alter table public.goal_progress add column week_start date not null default current_date;
alter table public.goal_progress alter column week_start drop default;
alter table public.goal_progress add primary key (goal_id, user_id, week_start);

-- Goals change only through the functions below (they keep counts in range and weeks right).
revoke insert, update, delete on public.shared_goals from authenticated;
revoke insert, update on public.goal_progress from authenticated;

-- Sets (or changes) the shared goal with a partner. Either partner can.
create function public.set_shared_goal(partner_id uuid, goal_title text, target int)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  pid uuid := private.partnership_with(partner_id);
begin
  if pid is null then raise exception 'not_partners'; end if;
  insert into public.shared_goals (partnership_id, title, target_count, week_start)
  values (pid, trim(goal_title), target, private.local_week_start((select auth.uid())))
  on conflict (partnership_id) do update
    set title = excluded.title, target_count = excluded.target_count;
end;
$$;

create function public.delete_shared_goal(partner_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  pid uuid := private.partnership_with(partner_id);
begin
  if pid is null then raise exception 'not_partners'; end if;
  delete from public.shared_goals where partnership_id = pid;
end;
$$;

-- "+1" (delta 1) or undo (delta -1) on your own count for this week, kept between 0 and the target.
create function public.bump_shared_goal(partner_id uuid, delta int)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  pid uuid := private.partnership_with(partner_id);
  g public.shared_goals;
  wk date := private.local_week_start(me);
  n int;
begin
  if pid is null then raise exception 'not_partners'; end if;
  if delta not in (-1, 1) then raise exception 'bad_delta'; end if;
  select * into g from public.shared_goals where partnership_id = pid;
  if not found then raise exception 'no_goal'; end if;

  insert into public.goal_progress as gp (goal_id, user_id, week_start, count)
  values (g.id, me, wk, greatest(0, least(g.target_count, delta)))
  on conflict (goal_id, user_id, week_start) do update
    set count = greatest(0, least(g.target_count, gp.count + delta))
  returning count into n;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cheers and nudges
-- ---------------------------------------------------------------------------

-- Direct inserts are closed: send_reaction checks the daily limit and the task.
revoke insert on public.reactions from authenticated;

-- Sends a cheer or nudge to a partner and creates a notification for them.
-- One of each kind per partner per day (the sender's day).
-- `about_task` is kept only if the sender may see its name: the partner's own task, not
-- private, and the partner shares task names with the sender. Otherwise it is dropped.
create function public.send_reaction(partner_id uuid, kind text, about_task uuid default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  task_ok uuid;
  task_title text;
  my_name text;
  my_color text;
begin
  if private.partnership_with(partner_id) is null then raise exception 'not_partners'; end if;
  if kind not in ('cheer', 'nudge') then raise exception 'bad_kind'; end if;

  if exists (
    select 1 from public.reactions r
    where r.from_user = me and r.to_user = partner_id and r.kind = send_reaction.kind
      and r.created_at >= (private.local_today(me)::timestamp at time zone private.tz_of(me))
  ) then
    raise exception 'already_sent';
  end if;

  if about_task is not null and private.share_level(partner_id, me) = 'full' then
    select k.id, k.title into task_ok, task_title
    from public.tasks k
    where k.id = about_task and k.user_id = partner_id and not k.is_private;
  end if;

  insert into public.reactions (from_user, to_user, kind, task_id)
  values (me, partner_id, kind, task_ok);

  select name, avatar_color into my_name, my_color from public.profiles where id = me;
  perform private.notify_friend_activity(
    partner_id, kind,
    jsonb_build_object(
      'from_id', me, 'from_name', my_name, 'from_color', my_color,
      'task_id', task_ok, 'task_title', task_title
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Partner list and activity feed
-- ---------------------------------------------------------------------------

-- Your partners, oldest partnership first.
--   their_level: what they let you see    my_level: what you let them see
--   today:       today's date where they are (for get_partner_day / get_partner_week)
--   goal_*:      the shared goal, with each person's count for their own current week
create function public.get_partner_list()
returns table (
  partner_id uuid,
  name text,
  avatar_color text,
  since timestamptz,
  streak int,
  today date,
  their_level text,
  my_level text,
  cheered_today boolean,
  nudged_today boolean,
  goal_title text,
  goal_target int,
  goal_mine int,
  goal_theirs int
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select (select auth.uid()) as id,
           (private.local_today((select auth.uid()))::timestamp
              at time zone private.tz_of((select auth.uid()))) as day_start
  ),
  pairs as (
    select p.id as pid, p.created_at,
           case when p.user_a = me.id then p.user_b else p.user_a end as other
    from public.partnerships p, me
    where me.id in (p.user_a, p.user_b)
  )
  select
    pairs.other,
    pr.name,
    pr.avatar_color,
    pairs.created_at,
    private.streak_of(pairs.other),
    private.local_today(pairs.other),
    private.share_level(pairs.other, me.id),
    private.share_level(me.id, pairs.other),
    exists (select 1 from public.reactions r where r.from_user = me.id and r.to_user = pairs.other
              and r.kind = 'cheer' and r.created_at >= me.day_start),
    exists (select 1 from public.reactions r where r.from_user = me.id and r.to_user = pairs.other
              and r.kind = 'nudge' and r.created_at >= me.day_start),
    g.title,
    g.target_count,
    coalesce((select gp.count from public.goal_progress gp
               where gp.goal_id = g.id and gp.user_id = me.id
                 and gp.week_start = private.local_week_start(me.id)), 0),
    coalesce((select gp.count from public.goal_progress gp
               where gp.goal_id = g.id and gp.user_id = pairs.other
                 and gp.week_start = private.local_week_start(pairs.other)), 0)
  from pairs
  cross join me
  join public.profiles pr on pr.id = pairs.other
  left join public.shared_goals g on g.partnership_id = pairs.pid
  order by pairs.created_at, pairs.other;
$$;

-- The "Recent activity" feed: the last 7 days, newest first, at most 20.
--   kind: cheer | nudge   (a partner sent you one; task_title is your own task)
--         joined          (you became partners)
--         finished        (a partner finished a task; only when they share task names with
--                          you and the task isn't private)
create function public.get_partner_activity()
returns table (
  kind text,
  partner_id uuid,
  partner_name text,
  partner_color text,
  task_title text,
  at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  pairs as (
    select p.created_at,
           case when p.user_a = me.id then p.user_b else p.user_a end as other
    from public.partnerships p, me
    where me.id in (p.user_a, p.user_b)
  ),
  full_view as (
    select pairs.other from pairs, me where private.share_level(pairs.other, me.id) = 'full'
  ),
  events as (
    select r.kind, r.from_user as who, k.title as task_title, r.created_at as at
    from public.reactions r
    join pairs on pairs.other = r.from_user
    cross join me
    left join public.tasks k on k.id = r.task_id and k.user_id = me.id
    where r.to_user = me.id and r.created_at > now() - interval '7 days'
    union all
    select 'joined', pairs.other, null, pairs.created_at
    from pairs
    where pairs.created_at > now() - interval '7 days'
    union all
    select 'finished', k.user_id, k.title, k.completed_at
    from public.tasks k
    join full_view f on f.other = k.user_id
    where k.repeat_freq = 'none' and k.status = 'done' and not k.is_private
      and k.completed_at > now() - interval '7 days'
    union all
    select 'finished', k.user_id, k.title, e.completed_at
    from public.task_exceptions e
    join public.tasks k on k.id = e.task_id
    join full_view f on f.other = k.user_id
    where e.status = 'done' and not k.is_private
      and e.completed_at > now() - interval '7 days'
  )
  select ev.kind, ev.who, pr.name, pr.avatar_color, ev.task_title, ev.at
  from events ev
  join public.profiles pr on pr.id = ev.who
  order by ev.at desc
  limit 20;
$$;

-- ---------------------------------------------------------------------------
-- Function access: signed-in users only
-- ---------------------------------------------------------------------------
revoke execute on function
  public.get_my_invite(),
  public.get_invite(text),
  public.accept_invite(text, text),
  public.set_shared_goal(uuid, text, int),
  public.delete_shared_goal(uuid),
  public.bump_shared_goal(uuid, int),
  public.send_reaction(uuid, text, uuid),
  public.get_partner_list(),
  public.get_partner_activity()
from public, anon;
grant execute on function
  public.get_my_invite(),
  public.get_invite(text),
  public.accept_invite(text, text),
  public.set_shared_goal(uuid, text, int),
  public.delete_shared_goal(uuid),
  public.bump_shared_goal(uuid, int),
  public.send_reaction(uuid, text, uuid),
  public.get_partner_list(),
  public.get_partner_activity()
to authenticated;

-- ---------------------------------------------------------------------------
-- Live updates (Realtime broadcast, private channels)
-- ---------------------------------------------------------------------------

-- Who may listen to a topic: user:<own id>, or partner:<id of one of your partners>.
create function private.can_listen(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when topic = 'user:' || (select auth.uid())::text then true
    when topic ~ '^partner:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.is_partner(substr(topic, 9)::uuid)
    else false
  end;
$$;
revoke execute on function private.can_listen(text) from public, anon;
grant execute on function private.can_listen(text) to authenticated;

-- Listening only; there is no insert policy, so the app can't send on these channels.
create policy "buddy: listen to own and partners' channels" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and private.can_listen(realtime.topic()));

-- Your tasks changed → tell your partners (unless only private tasks were involved).
create function private.on_task_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  was_private boolean;
  is_priv boolean;
begin
  if tg_table_name = 'tasks' then
    owner := coalesce(new.user_id, old.user_id);
    was_private := coalesce(old.is_private, true);
    is_priv := coalesce(new.is_private, true);
    if tg_op = 'INSERT' then was_private := is_priv; end if;
    if tg_op = 'DELETE' then is_priv := was_private; end if;
  else
    select k.user_id, k.is_private into owner, is_priv
    from public.tasks k where k.id = coalesce(new.task_id, old.task_id);
    was_private := is_priv;
  end if;

  if owner is not null and not (was_private and is_priv)
     and exists (select 1 from public.partnerships where owner in (user_a, user_b)) then
    perform private.signal('partner:' || owner::text, 'tasks');
  end if;
  return null;
end;
$$;

create trigger partner_signal after insert or update or delete on public.tasks
  for each row execute function private.on_task_change();
create trigger partner_signal after insert or update or delete on public.task_exceptions
  for each row execute function private.on_task_change();

-- Partnerships, share levels or goals changed → tell both people.
create function private.on_partnership_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pid uuid;
  a uuid;
  b uuid;
begin
  if tg_table_name = 'partnerships' then
    a := coalesce(new.user_a, old.user_a);
    b := coalesce(new.user_b, old.user_b);
  else
    if tg_table_name = 'goal_progress' then
      select g.partnership_id into pid from public.shared_goals g where g.id = coalesce(new.goal_id, old.goal_id);
    else
      pid := coalesce(new.partnership_id, old.partnership_id);
    end if;
    select p.user_a, p.user_b into a, b from public.partnerships p where p.id = pid;
  end if;
  if a is not null then
    perform private.signal('user:' || a::text, 'partners');
    perform private.signal('user:' || b::text, 'partners');
  end if;
  return null;
end;
$$;

create trigger partner_signal after insert or delete on public.partnerships
  for each row execute function private.on_partnership_change();
create trigger partner_signal after insert or update or delete on public.partnership_settings
  for each row execute function private.on_partnership_change();
create trigger partner_signal after insert or update or delete on public.shared_goals
  for each row execute function private.on_partnership_change();
create trigger partner_signal after insert or update or delete on public.goal_progress
  for each row execute function private.on_partnership_change();

-- A new notification → tell its owner.
create function private.on_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.signal('user:' || new.user_id::text, 'notification');
  return null;
end;
$$;

create trigger notify_signal after insert on public.notifications
  for each row execute function private.on_notification();

revoke execute on all functions in schema private from public, anon;
grant execute on function private.owns_task(uuid), private.is_member(uuid),
  private.is_partner(uuid), private.can_see_goal(uuid), private.can_listen(text) to authenticated;
revoke execute on function
  private.tz_of(uuid), private.local_today(uuid), private.local_week_start(uuid),
  private.partnership_with(uuid), private.share_level(uuid, uuid), private.streak_of(uuid),
  private.signal(text, text), private.notify_friend_activity(uuid, text, jsonb),
  private.new_invite_code(), private.on_task_change(), private.on_partnership_change(),
  private.on_notification()
from authenticated;
