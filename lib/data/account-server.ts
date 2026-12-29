import "server-only";

/** Changing the email and deleting the account, after checking it is really the signed-in user. Server only. */
import { FriendlyError, type Session } from "./assistant-server";
import { friendlyAuthError, hasPassword } from "./auth-rules";
import { adminClient, passwordCheckClient } from "./supabase/admin";

async function checkPassword(email: string, password: string): Promise<void> {
  const { error } = await passwordCheckClient().auth.signInWithPassword({ email, password });
  if (!error) return;
  const wrong = error.code === "invalid_credentials";
  throw new FriendlyError(wrong ? "That password isn't right." : friendlyAuthError(error), wrong ? 403 : 503);
}

/** Is "Confirm email" switched off in Supabase? If that can't be read, assume it is on. */
async function emailsNeedNoLink(): Promise<boolean> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    cache: "no-store",
  }).catch(() => null);
  return res?.ok ? (await res.json()).mailer_autoconfirm === true : false;
}

/**
 * Changes the sign-in email at once while "Confirm email" is off (owner's decision, Phase 14).
 * Supabase itself always waits for a link here, so this uses the secret key. Returns false, having
 * changed nothing, when "Confirm email" is on: the browser then asks Supabase to send the link.
 */
export async function changeOwnEmail({ userId }: Session, email: string, password: string): Promise<boolean> {
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) throw error;
  if (!hasPassword(data.user) || !data.user.email) throw new FriendlyError("You sign in with Google, so your email can't be changed here.", 403);
  await checkPassword(data.user.email, password);
  if (!(await emailsNeedNoLink())) return false;

  const done = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
  if (!done.error) return true;
  const taken = done.error.code === "email_exists" || done.error.code === "user_already_exists";
  if (taken) throw new FriendlyError("Another account already uses this email.", 409);
  throw new FriendlyError(friendlyAuthError(done.error), 400);
}

/**
 * `proof`: the password, or the account's email for people who only use Google. Deleting the auth
 * user deletes the profile and, through it, every row the person owns (on delete cascade).
 */
export async function deleteOwnAccount({ userId }: Session, proof: string): Promise<void> {
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) throw error;
  const { user } = data;
  const email = user.email ?? "";

  if (hasPassword(user)) {
    await checkPassword(email, proof);
  } else if (!email || proof.trim().toLowerCase() !== email.toLowerCase()) {
    throw new FriendlyError("That isn't this account's email.", 403);
  }

  const gone = await admin.auth.admin.deleteUser(userId);
  if (gone.error) throw gone.error;
}
