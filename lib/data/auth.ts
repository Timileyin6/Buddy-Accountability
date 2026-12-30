/**
 * Sign-in functions for the screens (browser only). Each returns a friendly `error` message
 * instead of throwing, so a screen just shows it. Wording lives in auth-rules.ts.
 */
import { stopPush } from "./push";
import { forgetPlanner } from "./saved-planner";
import { checkAuthForm, checkNewPassword, friendlyAuthError, safeNext } from "./auth-rules";
import { browserClient } from "./supabase/browser";
import { ONBOARDED_COOKIE } from "./supabase/proxy-cookie";

export type AuthResult = { error?: string; notice?: string };

const callbackUrl = (next: string) =>
  `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;

/** A full page load, so the proxy sees the new session at once and no old page is reused. */
export function go(path: string) {
  window.location.assign(safeNext(path));
}

export async function signIn(email: string, password: string, next: string): Promise<AuthResult> {
  const invalid = checkAuthForm("in", { email, password });
  if (invalid) return { error: invalid };
  const { error } = await browserClient().auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { error: friendlyAuthError(error) };
  go(next);
  return {};
}

export async function signUp(name: string, email: string, password: string, next: string): Promise<AuthResult> {
  const invalid = checkAuthForm("up", { name, email, password });
  if (invalid) return { error: invalid };
  const { data, error } = await browserClient().auth.signUp({
    email: email.trim(),
    password,
    options: {
      // The sign-up trigger copies these into the new profile.
      data: { name: name.trim(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      emailRedirectTo: callbackUrl(next),
    },
  });
  if (error) return { error: friendlyAuthError(error) };
  // With "Confirm email" on, Supabase hides a taken email by returning a user with no identities.
  if (data.user && data.user.identities?.length === 0) {
    return { error: friendlyAuthError({ code: "user_already_exists" }) };
  }
  if (!data.session) return { notice: "Check your email and tap the link to finish creating your account." };
  go(next); // the proxy sends a new account to Welcome
  return {};
}

/** Leaves for Google's sign-in page; Google sends the person back to /auth/callback. */
export async function signInWithGoogle(next: string): Promise<AuthResult> {
  const { error } = await browserClient().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next) },
  });
  return error ? { error: friendlyAuthError(error) } : {};
}

export async function sendPasswordReset(email: string): Promise<AuthResult> {
  if (checkAuthForm("in", { email, password: "x" })) return { error: "Please enter a valid email." };
  const { error } = await browserClient().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: callbackUrl("/reset-password"),
  });
  if (error) return { error: friendlyAuthError(error) };
  // Same message whether or not the account exists, so nobody can test which emails have accounts.
  return { notice: "If there's an account for this email, we've sent a link to reset your password." };
}

export async function setNewPassword(password: string): Promise<AuthResult> {
  const invalid = checkNewPassword(password);
  if (invalid) return { error: invalid };
  const { error } = await browserClient().auth.updateUser({ password });
  if (error) return { error: friendlyAuthError(error) };
  go("/");
  return {};
}

/** Welcome finished (or skipped): never show it again, then continue to `next`. */
export async function finishWelcome(next: string): Promise<AuthResult> {
  const supabase = browserClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    go("/sign-in");
    return {};
  }
  const { error } = await supabase
    .from("profiles")
    .update({ onboarded_at: new Date().toISOString() })
    .eq("id", data.user.id);
  if (error) return { error: "Couldn't save that. Check your connection and try again." };
  go(next);
  return {};
}

export async function signOut(): Promise<void> {
  await stopPush();
  await browserClient().auth.signOut();
  forgetPlanner();
  document.cookie = `${ONBOARDED_COOKIE}=; path=/; max-age=0`;
  go("/sign-in");
}
