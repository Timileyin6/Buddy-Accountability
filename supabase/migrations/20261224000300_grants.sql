-- Buddy: table privileges.
-- This Supabase project does not give the API roles any access to new tables by default, so
-- each table's access is granted here explicitly. RLS policies (first migration) then decide
-- WHICH rows a signed-in user can reach. Any new table added later needs its own grants.
--
-- anon (signed-out visitors): nothing.
-- authenticated (signed-in app users): only the actions the app needs, per table.
-- service_role (server code with the secret key, scheduled jobs): everything; it bypasses RLS.

grant select on public.profiles to authenticated;            -- column updates granted earlier

grant select, insert, update, delete on
  public.categories,
  public.tasks,
  public.task_exceptions,
  public.task_steps,
  public.focus_sessions,
  public.shared_goals,
  public.push_subscriptions,
  public.ai_conversations
to authenticated;

grant select, insert, delete on public.invites to authenticated;
grant select, delete on public.partnerships to authenticated;
grant select, insert, update on public.partnership_settings to authenticated;
grant select, insert on public.reactions to authenticated;
grant select, insert, update on public.goal_progress to authenticated;
grant select, delete on public.notifications to authenticated;  -- column updates granted earlier
grant select, delete on public.ai_messages to authenticated;
grant select on public.ai_proposals to authenticated;
-- reminder_log: no access for the app

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage on schema private to service_role;
grant execute on all functions in schema public to service_role;
