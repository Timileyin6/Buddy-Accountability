-- Buddy: your own devices hear when your planner changes, so a task added on the phone shows on an
-- open laptop. Same as the partner signals: private channel user:<you>, messages carry NO data.
--
-- Settings (profiles) send nothing: every device saves its own timezone there when it loads, so two
-- devices in different timezones would keep waking each other. Settings load when the app is opened
-- or returned to.

create function private.on_own_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
begin
  if tg_table_name in ('tasks', 'categories') then
    owner := coalesce(new.user_id, old.user_id);
  else
    -- Nothing is found when the whole task is being deleted: the task's own trigger tells it then.
    select k.user_id into owner from public.tasks k where k.id = coalesce(new.task_id, old.task_id);
  end if;
  if owner is not null then
    perform private.signal('user:' || owner::text, case when tg_table_name = 'categories' then 'account' else 'tasks' end);
  end if;
  return null;
end;
$$;
revoke execute on function private.on_own_change() from public, anon, authenticated;

create trigger own_signal after insert or update or delete on public.tasks
  for each row execute function private.on_own_change();
create trigger own_signal after insert or update or delete on public.task_exceptions
  for each row execute function private.on_own_change();
create trigger own_signal after insert or update or delete on public.task_steps
  for each row execute function private.on_own_change();
create trigger own_signal after insert or update or delete on public.categories
  for each row execute function private.on_own_change();
