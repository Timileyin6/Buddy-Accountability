-- Buddy: Settings → change email and delete account (Phase 14).

-- ---------------------------------------------------------------------------
-- Change email: the profile's copy follows the sign-in email (it was only copied at sign-up).
-- ---------------------------------------------------------------------------
create function private.on_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return null;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function private.on_user_email_change();

-- ---------------------------------------------------------------------------
-- Delete account: deleting the auth user deletes the profile, and every table's rows with it
-- (on delete cascade). What is left is the person's name in notifications that belong to their
-- friends ("Tolu cheered you on"): it becomes "Someone" (owner's decision, 2026-12-29).
-- Setting created_at makes the notification_text trigger write the sentence again.
-- ---------------------------------------------------------------------------
create function private.forget_person()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications
  set payload = (payload - 'from_id' - 'from_color') || '{"from_name": "Someone"}'::jsonb,
      created_at = created_at
  where type in ('cheer', 'nudge') and payload ->> 'from_id' = old.id::text;

  update public.notifications
  set payload = (payload - 'partner_id' - 'partner_color') || '{"partner_name": "Someone"}'::jsonb,
      created_at = created_at
  where type = 'partner_joined' and payload ->> 'partner_id' = old.id::text;
  return old;
end;
$$;

create trigger forget_person before delete on public.profiles
  for each row execute function private.forget_person();

revoke execute on function private.on_user_email_change(), private.forget_person()
from public, anon, authenticated;
