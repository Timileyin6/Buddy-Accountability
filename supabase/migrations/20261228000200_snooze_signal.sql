-- A snoozed reminder that comes back (private.run_notifications moves its created_at to now)
-- tells the app too, like a new notification, so it shows up live.
drop trigger notify_signal on public.notifications;
create trigger notify_signal after insert or update of created_at on public.notifications
  for each row execute function private.on_notification();
