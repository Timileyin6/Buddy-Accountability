-- Buddy: sign-up trigger, repeating tasks (expand_tasks) and partner views.

-- ---------------------------------------------------------------------------
-- Sign-up: create the profile and the six default categories
-- ---------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  palette text[] := array[
    '#4F7CFF', '#2BB3C0', '#22B07D', '#8BC34A', '#E0A100', '#FF8A3D',
    '#FF5C7A', '#E84393', '#A66CFF', '#6C5CE7', '#8D6E63', '#5F6368'
  ];
  tz text := meta ->> 'timezone';
begin
  if tz is null or not public.is_valid_timezone(tz) then
    tz := 'UTC';
  end if;

  insert into public.profiles (id, name, email, avatar_url, avatar_color, timezone)
  values (
    new.id,
    left(coalesce(nullif(trim(meta ->> 'name'), ''), nullif(trim(meta ->> 'full_name'), ''),
                  split_part(coalesce(new.email, ''), '@', 1)), 80),
    new.email,
    meta ->> 'avatar_url',
    palette[1 + floor(random() * 12)::int],
    tz
  );

  insert into public.categories (user_id, name, color, position) values
    (new.id, 'Research', '#4F7CFF', 0),
    (new.id, 'Classes',  '#FF8A3D', 1),
    (new.id, 'Study',    '#E0A100', 2),
    (new.id, 'Health',   '#22B07D', 3),
    (new.id, 'Work',     '#A66CFF', 4),
    (new.id, 'Personal', '#FF5C7A', 5);

  return new;
end;
$$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Repeating tasks
-- ---------------------------------------------------------------------------

-- Does a task with this pattern have an occurrence on local date d?
-- first_date = the local date of the first occurrence. Pure date maths, no timezone here.
--   daily:    every `intv` days from the first date
--   weekdays: Monday to Friday
--   weekly:   on repeat_days (1 = Mon … 7 = Sun), every `intv` weeks (weeks start on Monday)
--   monthly:  on the first date's day of the month, every `intv` months. In months without that
--             day (the 31st in April) it falls on the last day of the month (owner's decision).
create function public.task_occurs_on(
  freq text, intv int, days smallint[], first_date date, until date, d date
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select d >= first_date
     and (until is null or d <= until)
     and case freq
       when 'none' then d = first_date
       when 'daily' then (d - first_date) % intv = 0
       when 'weekdays' then extract(isodow from d) between 1 and 5
       when 'weekly' then
         extract(isodow from d)::smallint = any (days)
         and (((d - (extract(isodow from d)::int - 1))
               - (first_date - (extract(isodow from first_date)::int - 1))) / 7) % intv = 0
       when 'monthly' then
         ((extract(year from d) - extract(year from first_date)) * 12
           + extract(month from d) - extract(month from first_date))::int % intv = 0
         and extract(day from d) = least(
           extract(day from first_date),
           extract(day from (date_trunc('month', d::timestamp) + interval '1 month - 1 day'))
         )
       else false
     end;
$$;

-- THE one place repeating tasks become dates.
-- Returns every occurrence of `owner`'s tasks that overlaps [from_ts, to_ts), with
-- task_exceptions applied: skipped ones are left out, moved ones use their new times,
-- done ones have status 'done'. Dates are worked out in the owner's timezone, so a 9 AM task
-- stays at 9 AM local time across clock changes.
--
-- Runs with the caller's rights (security invoker), so RLS applies: people can only expand
-- their own tasks. The partner functions below call it with owner rights after checking
-- the partnership.
create function public.expand_tasks(owner uuid, from_ts timestamptz, to_ts timestamptz)
returns table (
  task_id uuid,
  occurrence_date date,
  start_at timestamptz,
  end_at timestamptz,
  status text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with prof as (
    select coalesce((select p.timezone from public.profiles p where p.id = owner), 'UTC') as tz
  ),
  t as (
    select
      k.id, k.repeat_freq, k.repeat_interval, k.repeat_days, k.repeat_until, k.status,
      (k.start_at at time zone prof.tz)::date as first_date,
      (k.start_at at time zone prof.tz)::time as local_time,
      k.end_at - k.start_at as dur,
      prof.tz
    from public.tasks k, prof
    where k.user_id = owner
  ),
  -- Local dates that could hold an occurrence overlapping the range. An occurrence that starts
  -- before from_ts can still overlap it, so look back by the task's length plus a day.
  candidates as (
    select t.*, d::date as d
    from t,
    -- plain timestamps (no timezone) so the session's timezone can't shift the dates
    lateral generate_series(
      greatest(
        t.first_date,
        (from_ts at time zone t.tz)::date - ceil(extract(epoch from t.dur) / 86400)::int - 1
      )::timestamp,
      least(coalesce(t.repeat_until, 'infinity'::date), (to_ts at time zone t.tz)::date + 1)::timestamp,
      interval '1 day'
    ) as d
  ),
  -- Planned occurrences without a moved exception
  planned as (
    select
      c.id as task_id,
      c.d as occurrence_date,
      ((c.d + c.local_time) at time zone c.tz) as start_at,
      ((c.d + c.local_time) at time zone c.tz) + c.dur as end_at,
      coalesce(e.status, case when c.repeat_freq = 'none' then c.status else 'todo' end) as status
    from candidates c
    left join public.task_exceptions e on e.task_id = c.id and e.occurrence_date = c.d
    where public.task_occurs_on(c.repeat_freq, c.repeat_interval, c.repeat_days,
                                c.first_date, c.repeat_until, c.d)
      and e.moved_start is null
      and coalesce(e.status, '') <> 'skipped'
  ),
  -- Moved occurrences. Looked up by their NEW time, so one moved into the range from a date
  -- outside it still shows up.
  moved as (
    select
      e.task_id, e.occurrence_date, e.moved_start as start_at, e.moved_end as end_at,
      e.status
    from public.task_exceptions e
    join t on t.id = e.task_id
    where e.moved_start is not null
      and e.status <> 'skipped'
      and e.moved_start < to_ts and e.moved_end > from_ts
      and public.task_occurs_on(t.repeat_freq, t.repeat_interval, t.repeat_days,
                                t.first_date, t.repeat_until, e.occurrence_date)
  )
  select * from planned p where p.start_at < to_ts and p.end_at > from_ts
  union all
  select * from moved
  order by start_at, task_id;
$$;
revoke execute on function public.expand_tasks(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.expand_tasks(uuid, timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Partner views (the ONLY way to see another person's tasks)
-- ---------------------------------------------------------------------------

-- Shared body of get_partner_day / get_partner_week. Not callable from the app.
-- Returns nothing unless the caller and `partner` are partners. Private tasks are never
-- returned. With share level 'busy', titles become 'Busy' and the category, task id and
-- status are hidden.
create function private.partner_tasks(partner uuid, from_ts timestamptz, to_ts timestamptz)
returns table (
  task_id uuid,
  occurrence_date date,
  start_at timestamptz,
  end_at timestamptz,
  status text,
  title text,
  category_name text,
  color text
)
language sql
stable
security definer
set search_path = ''
as $$
  with pair as (
    select p.id
    from public.partnerships p
    where p.user_a = least((select auth.uid()), partner)
      and p.user_b = greatest((select auth.uid()), partner)
      and (select auth.uid()) <> partner
  ),
  -- What `partner` lets the caller see: their setting for this partnership, else their default
  level as (
    select coalesce(
      (select s.share_level from public.partnership_settings s, pair
        where s.partnership_id = pair.id and s.user_id = partner),
      (select pr.share_level from public.profiles pr where pr.id = partner),
      'busy'
    ) as share_level
  )
  select
    case when level.share_level = 'full' then x.task_id end,
    x.occurrence_date,
    x.start_at,
    x.end_at,
    case when level.share_level = 'full' then x.status end,
    case when level.share_level = 'full' then k.title else 'Busy' end,
    case when level.share_level = 'full' then c.name end,
    case when level.share_level = 'full' then c.color end
  from pair, level,
       public.expand_tasks(partner, from_ts, to_ts) x
       join public.tasks k on k.id = x.task_id
       left join public.categories c on c.id = k.category_id
  where not k.is_private
  order by x.start_at;
$$;
revoke execute on function private.partner_tasks(uuid, timestamptz, timestamptz) from public, anon, authenticated;

-- A partner's tasks on one day. `day` is a date in the partner's own timezone.
create function public.get_partner_day(partner_id uuid, day date)
returns table (
  task_id uuid,
  occurrence_date date,
  start_at timestamptz,
  end_at timestamptz,
  status text,
  title text,
  category_name text,
  color text
)
language sql
stable
security definer
set search_path = ''
as $$
  with prof as (
    select coalesce((select timezone from public.profiles where id = partner_id), 'UTC') as tz
  )
  select x.*
  from prof, private.partner_tasks(
    partner_id,
    (day::timestamp at time zone prof.tz),
    ((day + 1)::timestamp at time zone prof.tz)
  ) x;
$$;
revoke execute on function public.get_partner_day(uuid, date) from public, anon;
grant execute on function public.get_partner_day(uuid, date) to authenticated;

-- A partner's tasks for the 7 days starting `week_start` (a date in the partner's timezone).
create function public.get_partner_week(partner_id uuid, week_start date)
returns table (
  task_id uuid,
  occurrence_date date,
  start_at timestamptz,
  end_at timestamptz,
  status text,
  title text,
  category_name text,
  color text
)
language sql
stable
security definer
set search_path = ''
as $$
  with prof as (
    select coalesce((select timezone from public.profiles where id = partner_id), 'UTC') as tz
  )
  select x.*
  from prof, private.partner_tasks(
    partner_id,
    (week_start::timestamp at time zone prof.tz),
    ((week_start + 7)::timestamp at time zone prof.tz)
  ) x;
$$;
revoke execute on function public.get_partner_week(uuid, date) from public, anon;
grant execute on function public.get_partner_week(uuid, date) to authenticated;
