-- Buddy: planning assistant (Phase 12). Daily message count, saving replies, Keep and Undo.
-- All functions here are for server code only (service_role), which passes the signed-in user's id.

-- ---------------------------------------------------------------------------
-- Messages sent to the AI per user and day (UTC). Kept apart from ai_messages, because people
-- can delete their chat and that must not give them more messages.
-- ---------------------------------------------------------------------------
create table public.ai_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  messages int not null default 0 check (messages >= 0),
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;  -- no policies: the app can't see or change it
revoke all on public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Counts one message. False when the user has used today's messages.
create function public.take_ai_message(p_user uuid, p_limit int)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.ai_usage as u (user_id, day, messages)
  values (p_user, (now() at time zone 'UTC')::date, 1)
  on conflict (user_id, day) do update set messages = u.messages + 1 where u.messages < p_limit;
  return found;
end;
$$;

-- Gives a message back when the AI could not answer it.
create function public.return_ai_message(p_user uuid)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.ai_usage set messages = greatest(messages - 1, 0)
  where user_id = p_user and day = (now() at time zone 'UTC')::date;
$$;

-- ---------------------------------------------------------------------------
-- Saves a message, its reply and the plan (if any) together. One conversation per user.
-- ---------------------------------------------------------------------------
create function public.save_ai_reply(p_user uuid, p_message text, p_reply text, p_changes jsonb default null)
returns table (message_id uuid, reply_id uuid, proposal_id uuid)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  conv uuid;
  at timestamptz;
begin
  -- one at a time per user, so two tabs can't start two conversations
  perform pg_advisory_xact_lock(hashtextextended('ai:' || p_user::text, 0));
  at := clock_timestamp();
  select c.id into conv from public.ai_conversations c where c.user_id = p_user order by c.created_at desc limit 1;
  if conv is null then
    insert into public.ai_conversations (user_id) values (p_user) returning id into conv;
  end if;
  insert into public.ai_messages (conversation_id, user_id, role, content, created_at)
  values (conv, p_user, 'user', p_message, at) returning id into message_id;
  insert into public.ai_messages (conversation_id, user_id, role, content, created_at)
  values (conv, p_user, 'assistant', p_reply, at + interval '1 millisecond') returning id into reply_id;
  if p_changes is not null then
    insert into public.ai_proposals (user_id, message_id, changes)
    values (p_user, reply_id, p_changes) returning id into proposal_id;
  end if;
  return next;
end;
$$;

-- ---------------------------------------------------------------------------
-- Keep and Undo
-- ---------------------------------------------------------------------------

-- How each moved day was before Keep: one entry per change, in the same order.
alter table public.ai_proposals add column before jsonb;

-- Puts a pending plan in the calendar: all of it, or nothing.
-- Returns 'kept', 'decided' (already kept or undone) or 'changed' (a task isn't where the plan
-- found it any more).
create function public.keep_ai_proposal(p_user uuid, p_id uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.ai_proposals;
  c jsonb;
  t public.tasks;
  e public.task_exceptions;
  saved jsonb := '[]';
  remind int;
begin
  select * into p from public.ai_proposals where id = p_id and user_id = p_user for update;
  if not found or p.status <> 'pending' then return 'decided'; end if;
  select default_reminder_minutes into remind from public.profiles where id = p_user;

  -- First look at (and lock) every task that moves, so nothing is written if one has changed.
  for c in select x.value from jsonb_array_elements(p.changes) with ordinality x(value, n) order by x.n loop
    if c ->> 'type' = 'move' then
      select * into t from public.tasks where id = (c ->> 'task_id')::uuid and user_id = p_user for update;
      if not found then return 'changed'; end if;
      if not exists (
        select 1 from public.expand_tasks(p_user, (c ->> 'from_start')::timestamptz, (c ->> 'from_end')::timestamptz) o
        where o.task_id = t.id and o.occurrence_date = (c ->> 'occurrence_date')::date and o.status = 'todo'
          and o.start_at = (c ->> 'from_start')::timestamptz and o.end_at = (c ->> 'from_end')::timestamptz
      ) or (t.repeat_freq <> 'none') <> (c ->> 'repeating')::boolean then
        return 'changed';
      end if;
      if t.repeat_freq = 'none' then
        saved := saved || jsonb_build_array(jsonb_build_object('start_at', t.start_at, 'end_at', t.end_at));
      else
        select * into e from public.task_exceptions
        where task_id = t.id and occurrence_date = (c ->> 'occurrence_date')::date;
        saved := saved || jsonb_build_array(
          case when found then jsonb_build_object('start_at', e.moved_start, 'end_at', e.moved_end) else 'null'::jsonb end);
      end if;
    else
      saved := saved || '[null]'::jsonb;
    end if;
  end loop;

  for c in select x.value from jsonb_array_elements(p.changes) with ordinality x(value, n) order by x.n loop
    if c ->> 'type' = 'add' then
      insert into public.tasks (id, user_id, category_id, title, start_at, end_at, reminder_minutes)
      values ((c ->> 'task_id')::uuid, p_user,
              -- the category may have been deleted since
              (select k.id from public.categories k where k.id = (c ->> 'category_id')::uuid and k.user_id = p_user),
              c ->> 'title', (c ->> 'start_at')::timestamptz, (c ->> 'end_at')::timestamptz, remind);
    elsif (c ->> 'repeating')::boolean then
      insert into public.task_exceptions as x (task_id, occurrence_date, moved_start, moved_end)
      values ((c ->> 'task_id')::uuid, (c ->> 'occurrence_date')::date,
              (c ->> 'start_at')::timestamptz, (c ->> 'end_at')::timestamptz)
      on conflict (task_id, occurrence_date)
      do update set moved_start = excluded.moved_start, moved_end = excluded.moved_end;
    else
      update public.tasks set start_at = (c ->> 'start_at')::timestamptz, end_at = (c ->> 'end_at')::timestamptz
      where id = (c ->> 'task_id')::uuid and user_id = p_user;
    end if;
  end loop;

  update public.ai_proposals set status = 'kept', before = saved, decided_at = now() where id = p_id;
  return 'kept';
end;
$$;

-- Undoes a plan. Pending: nothing was changed, so it is only marked. Kept: added tasks are
-- removed and moved ones go back. A task the user has changed or finished since is left alone.
-- Returns how many were left alone, or -1 when there is nothing to undo.
create function public.undo_ai_proposal(p_user uuid, p_id uuid)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  p public.ai_proposals;
  c jsonb;
  was jsonb;
  i int;
  left_alone int := 0;
begin
  select * into p from public.ai_proposals where id = p_id and user_id = p_user for update;
  if not found or p.status = 'undone' then return -1; end if;

  if p.status = 'kept' then
    for i in 0 .. jsonb_array_length(p.changes) - 1 loop
      c := p.changes -> i;
      was := p.before -> i;
      if c ->> 'type' = 'add' then
        delete from public.tasks k
        where k.id = (c ->> 'task_id')::uuid and k.user_id = p_user
          and k.title = c ->> 'title' and k.notes = '' and k.status = 'todo'
          and k.repeat_freq = 'none' and not k.is_private
          and k.start_at = (c ->> 'start_at')::timestamptz and k.end_at = (c ->> 'end_at')::timestamptz
          and (k.category_id is null or k.category_id = (c ->> 'category_id')::uuid)
          and not exists (select 1 from public.task_steps s where s.task_id = k.id);
        -- already deleted by the user counts as undone
        if not found and exists (select 1 from public.tasks k where k.id = (c ->> 'task_id')::uuid) then
          left_alone := left_alone + 1;
        end if;
      elsif not (c ->> 'repeating')::boolean then
        update public.tasks k
        set start_at = (was ->> 'start_at')::timestamptz, end_at = (was ->> 'end_at')::timestamptz
        where k.id = (c ->> 'task_id')::uuid and k.user_id = p_user
          and k.status = 'todo' and k.repeat_freq = 'none'
          and k.start_at = (c ->> 'start_at')::timestamptz and k.end_at = (c ->> 'end_at')::timestamptz;
        if not found then left_alone := left_alone + 1; end if;
      else
        if jsonb_typeof(was) = 'null' then
          delete from public.task_exceptions x
          using public.tasks k
          where k.id = x.task_id and k.user_id = p_user
            and x.task_id = (c ->> 'task_id')::uuid and x.occurrence_date = (c ->> 'occurrence_date')::date
            and x.status = 'todo'
            and x.moved_start = (c ->> 'start_at')::timestamptz and x.moved_end = (c ->> 'end_at')::timestamptz;
        else
          update public.task_exceptions x
          set moved_start = (was ->> 'start_at')::timestamptz, moved_end = (was ->> 'end_at')::timestamptz
          from public.tasks k
          where k.id = x.task_id and k.user_id = p_user
            and x.task_id = (c ->> 'task_id')::uuid and x.occurrence_date = (c ->> 'occurrence_date')::date
            and x.status = 'todo'
            and x.moved_start = (c ->> 'start_at')::timestamptz and x.moved_end = (c ->> 'end_at')::timestamptz;
        end if;
        if not found then left_alone := left_alone + 1; end if;
      end if;
    end loop;
  end if;

  update public.ai_proposals set status = 'undone', decided_at = now() where id = p_id;
  return left_alone;
end;
$$;

revoke execute on function
  public.take_ai_message(uuid, int), public.return_ai_message(uuid),
  public.save_ai_reply(uuid, text, text, jsonb),
  public.keep_ai_proposal(uuid, uuid), public.undo_ai_proposal(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.take_ai_message(uuid, int), public.return_ai_message(uuid),
  public.save_ai_reply(uuid, text, text, jsonb),
  public.keep_ai_proposal(uuid, uuid), public.undo_ai_proposal(uuid, uuid)
to service_role;
