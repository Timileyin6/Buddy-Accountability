-- Buddy: the signed-in user's own streak, for Profile (Phase 13). The same calculation partners
-- and streak notifications use (private.streak_of), so everyone sees the same number.
create function public.my_streak()
returns table (current int, best int)
language sql
stable
security definer
set search_path = ''
as $$
  select s.n, greatest(s.n, p.best_streak)
  from public.profiles p, lateral (select private.streak_of(p.id) as n) s
  where p.id = (select auth.uid());
$$;
revoke execute on function public.my_streak() from public, anon;
grant execute on function public.my_streak() to authenticated;
