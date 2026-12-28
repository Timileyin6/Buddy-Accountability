-- The trigger that writes payload.text runs the private text functions, which nobody else may
-- call. Run it as its owner so a notification made by server code (service role) works too.
alter function private.set_notification_text() security definer;
