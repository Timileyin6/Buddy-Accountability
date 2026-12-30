-- Buddy: tighter access (Phase 15 security review). Nothing here changes what the app can do.

-- Supabase gives the app's roles TRUNCATE, REFERENCES and TRIGGER on new tables. The app never
-- needs them, and TRUNCATE (emptying a table) ignores Row Level Security.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;

-- Invite links are made only by get_my_invite(), which picks a random code and 7 days. Adding rows
-- directly would let someone choose their own code and expiry date.
drop policy "invites: create own" on public.invites;
revoke insert on public.invites from authenticated;

-- The push sender posts to this address, so it must be a normal https address: a named site, with
-- no port, sign-in part or number address.
alter table public.push_subscriptions add constraint push_subscriptions_endpoint_check
  check (endpoint ~ '^https://([a-z0-9-]+\.)+[a-z][a-z0-9-]*/' and length(endpoint) <= 2048);
