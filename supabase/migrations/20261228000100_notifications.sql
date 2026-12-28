-- Phase 11: notifications.
--
-- Every minute pg_cron runs private.run_notifications(), which creates task reminders, the
-- 7 AM morning summary, the Sunday 6 PM weekly summary and streak notifications (each in the
-- user's own timezone, respecting their Settings toggles; reminder_log stops repeats), and
-- brings back snoozed reminders. Then, if anything is waiting to be pushed, it calls the
-- `send-push` Edge Function, which takes the waiting notifications (take_pushes) and sends
-- them as web push messages to the user's devices (push_subscriptions).
--
-- The text of every notification is written in ONE place, private.notification_text(), and
-- kept in payload.text: the app shows it and the push message carries it.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Table changes
-- ---------------------------------------------------------------------------

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in
  ('reminder', 'ai_tip', 'cheer', 'nudge', 'partner_joined', 'streak', 'weekly_summary', 'morning_summary'));

-- When it was handed to the push sender (null = not yet). Older notifications are never pushed.
alter table public.notifications add column pushed_at timestamptz;
update public.notifications set pushed_at = created_at;
create index notifications_unpushed_idx on public.notifications (created_at) where pushed_at is null;
create index notifications_snoozed_idx on public.notifications (snoozed_until) where snoozed_until is not null;

alter table public.reminder_log drop constraint reminder_log_kind_check;
alter table public.reminder_log add constraint reminder_log_kind_check check (kind in
  ('reminder', 'morning_summary', 'weekly_summary', 'streak'));

-- ---------------------------------------------------------------------------
-- Notification text
-- ---------------------------------------------------------------------------

-- "1 minute" / "5 minutes"
create function private.minutes_text(n int)
returns text
language sql
immutable
set search_path = ''
as $$
  select n || case when n = 1 then ' minute' else ' minutes' end;
$$;

-- The sentence shown for a notification. `at` is when it is delivered (reminders say how
-- long until the task starts, worked out from then).
create function private.notification_text(kind text, p jsonb, at timestamptz)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  mins int;
begin
  case kind
    when 'reminder' then
      mins := round(extract(epoch from ((p ->> 'start_at')::timestamptz - at)) / 60);
      if mins > 0 then return (p ->> 'title') || ' starts in ' || private.minutes_text(mins) || '.';
      elsif mins = 0 then return (p ->> 'title') || ' starts now.';
      else return (p ->> 'title') || ' started ' || private.minutes_text(-mins) || ' ago.';
      end if;
    when 'morning_summary' then
      if (p ->> 'count')::int = 1 then
        return 'Good morning. You have 1 task today: ' || (p ->> 'first_title') || ' at ' || (p ->> 'first_time') || '.';
      end if;
      return 'Good morning. You have ' || (p ->> 'count') || ' tasks today, starting with '
        || (p ->> 'first_title') || ' at ' || (p ->> 'first_time') || '.';
    when 'weekly_summary' then
      if p ->> 'top_category' is null then return 'Your weekly summary is ready.'; end if;
      return 'Your weekly summary is ready. ' || (p ->> 'top_category') || ' took the most time.';
    when 'streak' then
      return 'You hit a ' || (p ->> 'days') || '-day streak. Keep it going tomorrow.';
    when 'cheer' then
      if p ->> 'task_title' is null then return (p ->> 'from_name') || ' cheered you on.'; end if;
      return (p ->> 'from_name') || ' cheered you on for finishing ' || (p ->> 'task_title') || '.';
    when 'nudge' then
      if p ->> 'task_title' is null then return (p ->> 'from_name') || ' nudged you.'; end if;
      return (p ->> 'from_name') || ' nudged you about ' || (p ->> 'task_title') || '.';
    when 'partner_joined' then
      return (p ->> 'partner_name') || ' accepted your invite. You are now accountability partners.';
    else
      -- ai_tip (Phase 12) brings its own text.
      return coalesce(p ->> 'text', '');
  end case;
end;
$$;

-- Keeps payload.text up to date when a notification is made, or re-delivered after a snooze.
create function private.set_notification_text()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.type <> 'ai_tip' then
    new.payload := new.payload
      || jsonb_build_object('text', private.notification_text(new.type, new.payload, new.created_at));
  end if;
  return new;
end;
$$;

create trigger notification_text
  before insert or update of created_at on public.notifications
  for each row execute function private.set_notification_text();

-- Text for notifications made before this migration.
update public.notifications set created_at = created_at;

-- ---------------------------------------------------------------------------
-- The scheduled job
-- ---------------------------------------------------------------------------

-- How late a reminder may still be sent if the job was down for a while.
create function private.reminder_grace()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '10 minutes' $$;

-- Streak milestones: 3, 5, 7, 14, 21, 30, then every 30 days (DECISIONS → Feature details).
create function private.is_streak_milestone(n int)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select n in (3, 5, 7, 14, 21, 30) or (n > 30 and n % 30 = 0);
$$;

-- Creates every notification that is due at `at` (normally now; tests pass other times).
-- Running it twice for the same minute creates nothing new.
create function private.run_notifications(at timestamptz default now())
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  u record;
  n int;
  top text;
  first_row record;
begin
  -- 1. Snoozed reminders come back: unread again, sent again, with fresh text.
  update public.notifications
     set snoozed_until = null, read_at = null, pushed_at = null, created_at = at
   where snoozed_until <= at;

  -- 2. Task reminders: an occurrence whose reminder time (start − reminder_minutes) has come.
  with people as materialized (
    select p.id from public.profiles p
    where p.notify_reminders
      and exists (select 1 from public.tasks t where t.user_id = p.id and t.reminder_minutes is not null)
  ),
  due as (
    select p.id as user_id, x.task_id, x.occurrence_date, x.start_at, k.title, c.color
    from people p
    cross join lateral public.expand_tasks(
      p.id, at - private.reminder_grace(), at + interval '1441 minutes'
    ) x
    join public.tasks k on k.id = x.task_id
    left join public.categories c on c.id = k.category_id
    where k.reminder_minutes is not null
      and x.status = 'todo'
      and x.start_at - make_interval(mins => k.reminder_minutes) <= at
      and x.start_at - make_interval(mins => k.reminder_minutes) > at - private.reminder_grace()
  ),
  logged as (
    insert into public.reminder_log (user_id, task_id, occurrence_date, kind, sent_at)
    select user_id, task_id, occurrence_date, 'reminder', at from due
    on conflict do nothing
    returning user_id, task_id, occurrence_date
  )
  insert into public.notifications (user_id, type, payload, created_at)
  select d.user_id, 'reminder',
         jsonb_build_object(
           'task_id', d.task_id, 'occurrence_date', d.occurrence_date,
           'start_at', d.start_at, 'title', d.title, 'color', d.color
         ),
         at
  from due d
  join logged l using (user_id, task_id, occurrence_date);

  -- 3. Morning summary at 7 AM where the user is (sent up to 7:30 if the job was late).
  --    Skipped on days with nothing planned.
  for u in
    select p.id, p.timezone as tz, (at at time zone p.timezone)::date as today
    from public.profiles p
    where p.notify_morning_summary
      and (at at time zone p.timezone)::time >= time '07:00'
      and (at at time zone p.timezone)::time < time '07:30'
      and not exists (
        select 1 from public.reminder_log r
        where r.user_id = p.id and r.task_id is null and r.kind = 'morning_summary'
          and r.occurrence_date = (at at time zone p.timezone)::date
      )
  loop
    select count(*) over () as cnt, k.title, x.start_at
      into first_row
      from public.expand_tasks(
        u.id, (u.today::timestamp at time zone u.tz), ((u.today + 1)::timestamp at time zone u.tz)
      ) x
      join public.tasks k on k.id = x.task_id
     where x.status <> 'skipped' and x.occurrence_date = u.today
     order by x.start_at
     limit 1;
    continue when not found;

    insert into public.reminder_log (user_id, task_id, occurrence_date, kind, sent_at)
    values (u.id, null, u.today, 'morning_summary', at)
    on conflict do nothing;
    if found then
      insert into public.notifications (user_id, type, payload, created_at)
      values (u.id, 'morning_summary',
              jsonb_build_object(
                'count', first_row.cnt, 'first_title', first_row.title,
                'first_time', to_char(first_row.start_at at time zone u.tz, 'FMHH12:MI AM')
              ),
              at);
    end if;
  end loop;

  -- 4. Weekly summary on Sunday at 6 PM where the user is (up to 6:30 if late).
  --    "Most time" = the category with the most hours of finished tasks in the last 7 days.
  for u in
    select p.id, p.timezone as tz, (at at time zone p.timezone)::date as today
    from public.profiles p
    where p.notify_weekly_summary
      and extract(isodow from (at at time zone p.timezone)) = 7
      and (at at time zone p.timezone)::time >= time '18:00'
      and (at at time zone p.timezone)::time < time '18:30'
  loop
    insert into public.reminder_log (user_id, task_id, occurrence_date, kind, sent_at)
    values (u.id, null, u.today, 'weekly_summary', at)
    on conflict do nothing;
    continue when not found;

    select c.name into top
      from public.expand_tasks(
        u.id, ((u.today - 6)::timestamp at time zone u.tz), ((u.today + 1)::timestamp at time zone u.tz)
      ) x
      join public.tasks k on k.id = x.task_id
      join public.categories c on c.id = k.category_id
     where x.status = 'done' and x.occurrence_date between u.today - 6 and u.today
     group by c.id, c.name
     order by sum(x.end_at - x.start_at) desc, c.name
     limit 1;

    insert into public.notifications (user_id, type, payload, created_at)
    values (u.id, 'weekly_summary', jsonb_build_object('top_category', top), at);
  end loop;

  -- 5. Streaks: for people who finished something in the last 15 minutes. Also keeps best_streak.
  for u in
    select p.id, p.notify_streak_alerts as alerts, (at at time zone p.timezone)::date as today
    from public.profiles p
    where exists (
        select 1 from public.tasks k
        where k.user_id = p.id and k.completed_at > at - interval '15 minutes'
      )
      or exists (
        select 1 from public.task_exceptions e join public.tasks k on k.id = e.task_id
        where k.user_id = p.id and e.completed_at > at - interval '15 minutes'
      )
  loop
    n := private.streak_of(u.id);
    update public.profiles set best_streak = n where id = u.id and best_streak < n;
    continue when not (u.alerts and private.is_streak_milestone(n));

    insert into public.reminder_log (user_id, task_id, occurrence_date, kind, sent_at)
    values (u.id, null, u.today, 'streak', at)
    on conflict do nothing;
    if found then
      insert into public.notifications (user_id, type, payload, created_at)
      values (u.id, 'streak', jsonb_build_object('days', n), at);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Push
-- ---------------------------------------------------------------------------

-- Hands the waiting notifications (from the last 10 minutes) to the push sender, once each:
-- one row per notification per device. Only the Edge Function (service role) may call it.
create function public.take_pushes()
returns table (notification_id uuid, endpoint text, p256dh text, auth text, body text, url text)
language sql
volatile
security definer
set search_path = ''
as $$
  with taken as (
    update public.notifications n
       set pushed_at = now()
     where n.pushed_at is null
       and n.snoozed_until is null
       and n.created_at > now() - interval '10 minutes'
    returning n.id, n.user_id, n.type, n.payload
  )
  select t.id, s.endpoint, s.keys ->> 'p256dh', s.keys ->> 'auth', t.payload ->> 'text', '/notifications'
  from taken t
  join public.push_subscriptions s on s.user_id = t.user_id;
$$;

revoke execute on function public.take_pushes() from public, anon, authenticated;
grant execute on function public.take_pushes() to service_role;

-- Calls the send-push Edge Function when something is waiting. Its address and the shared
-- secret are kept in Supabase Vault (scripts/push-setup.mjs puts them there); until then
-- nothing is pushed, but notifications still appear in the app.
create function private.call_push_sender()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  fn_url text;
  fn_secret text;
begin
  if not exists (
    select 1 from public.notifications
    where pushed_at is null and snoozed_until is null and created_at > now() - interval '10 minutes'
  ) then
    return;
  end if;
  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'push_sender_url';
  select decrypted_secret into fn_secret from vault.decrypted_secrets where name = 'push_sender_secret';
  if fn_url is null or fn_secret is null then return; end if;
  perform net.http_post(
    url := fn_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', fn_secret),
    timeout_milliseconds := 10000
  );
end;
$$;

revoke execute on function private.minutes_text(int), private.notification_text(text, jsonb, timestamptz),
  private.set_notification_text(), private.reminder_grace(), private.is_streak_milestone(int),
  private.run_notifications(timestamptz), private.call_push_sender()
  from public, anon, authenticated;

-- People may delete their own push subscriptions and add new ones, never change one in place.
revoke update on public.push_subscriptions from anon, authenticated;

-- Every minute.
select cron.schedule(
  'buddy-notifications',
  '* * * * *',
  $$ select private.run_notifications(); select private.call_push_sender(); $$
);
