/**
 * Settings → Account and "Your data" (browser only): change email or password, download everything,
 * delete the account. Email and password changes ask for the current password first. Each returns a
 * friendly `error` instead of throwing, like auth.ts.
 */
import { checkAuthForm, checkNewPassword, friendlyAuthError, type AuthErrorLike } from "./auth-rules";
import { go, type AuthResult } from "./auth";
import { buildExport, exportFileName, type ExportRows } from "./export";
import { stopPush } from "./push";
import { forgetPlanner } from "./saved-planner";
import { browserClient } from "./supabase/browser";
import { ONBOARDED_COOKIE } from "./supabase/proxy-cookie";
import { allRows } from "./tasks";

export const WRONG_PASSWORD = "That password isn't right.";
const NOT_REACHED = "Can't reach the server. Check your connection.";

/** Checks the signed-in person's password. Returns the message to show, or null when it's right. */
async function passwordProblem(password: string): Promise<string | null> {
  if (!password) return "Please enter your current password.";
  const { auth } = browserClient();
  const { data, error } = await auth.getUser();
  if (!data.user?.email) return friendlyAuthError(error);
  const res = await auth.signInWithPassword({ email: data.user.email, password });
  if (!res.error) return null;
  return res.error.code === "invalid_credentials" ? WRONG_PASSWORD : friendlyAuthError(res.error);
}

const message = (e: AuthErrorLike) =>
  e?.code === "email_exists" || e?.code === "user_already_exists"
    ? "Another account already uses this email."
    : friendlyAuthError(e);

/** What is wrong with the new email, or null. It is typed twice, because no confirmation email is sent. */
export function newEmailProblem(current: string, email: string, repeat: string): string | null {
  const next = email.trim().toLowerCase();
  const invalid = checkAuthForm("in", { email: next, password: "x" });
  if (invalid) return invalid;
  if (next !== repeat.trim().toLowerCase()) return "The two emails don't match.";
  if (next === current.trim().toLowerCase()) return "That's already your email.";
  return null;
}

/** Sends JSON to our own server. Returns the message to show when it didn't work. */
async function post(path: string, body: unknown): Promise<{ error: string } | { data: Record<string, unknown> }> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    return res.ok ? { data } : { error: data.error ?? NOT_REACHED };
  } catch {
    // No connection, or signed out (the answer is then the Sign in page, not JSON).
    return { error: NOT_REACHED };
  }
}

/** `notice` is set when the new address must be confirmed first ("Confirm email" on in Supabase). */
export async function changeEmail(current: string, email: string, repeat: string, password: string): Promise<AuthResult> {
  const problem = newEmailProblem(current, email, repeat) ?? (password ? null : "Please enter your current password.");
  if (problem) return { error: problem };
  const next = email.trim().toLowerCase();
  const res = await post("/api/account/email", { email: next, password });
  if ("error" in res) return res;
  if (res.data.changed) return {};
  const { error } = await browserClient().auth.updateUser({ email: next });
  if (error) return { error: message(error) };
  return { notice: "Check your new email and tap the link to finish the change." };
}

export async function changePassword(current: string, password: string): Promise<AuthResult> {
  const problem = checkNewPassword(password) ?? (await passwordProblem(current));
  if (problem) return { error: problem };
  const { error } = await browserClient().auth.updateUser({ password });
  if (!error) return {};
  return { error: error.code === "same_password" ? "That's already your password. Choose a new one." : message(error) };
}

/** Reads all of your own rows (RLS allows no others) and saves them as a JSON file. Throws a friendly message. */
export async function downloadMyData(userId: string): Promise<void> {
  const db = browserClient();
  const failed = "Couldn't get all of your data. Check your connection and try again.";
  const now = new Date();
  const [profile, categories, tasks, focus, partnerships, partnerSettings, goals, progress, reactions, invites, notifications, messages, proposals] =
    await Promise.all([
      allRows((a, b) => db.from("profiles").select("*").eq("id", userId).order("id").range(a, b), failed),
      allRows((a, b) => db.from("categories").select("*").order("id").range(a, b), failed),
      allRows((a, b) => db.from("tasks").select("*, task_steps(*), task_exceptions(*)").order("id").range(a, b), failed),
      allRows((a, b) => db.from("focus_sessions").select("*").order("id").range(a, b), failed),
      allRows((a, b) => db.from("partnerships").select("id, created_at").order("id").range(a, b), failed),
      allRows((a, b) => db.from("partnership_settings").select("partnership_id, share_level").eq("user_id", userId).order("partnership_id").range(a, b), failed),
      allRows((a, b) => db.from("shared_goals").select("*").order("id").range(a, b), failed),
      allRows((a, b) => db.from("goal_progress").select("goal_id, week_start, count").eq("user_id", userId).order("goal_id").order("week_start").range(a, b), failed),
      allRows((a, b) => db.from("reactions").select("*").order("id").range(a, b), failed),
      allRows((a, b) => db.from("invites").select("code, created_at, expires_at, accepted_at").order("code").range(a, b), failed),
      allRows((a, b) => db.from("notifications").select("*").order("id").range(a, b), failed),
      allRows((a, b) => db.from("ai_messages").select("id, role, content, created_at").order("created_at").order("id").range(a, b), failed),
      allRows((a, b) => db.from("ai_proposals").select("message_id, changes, status, created_at, decided_at").order("created_at").order("id").range(a, b), failed),
    ]);
  const rows: ExportRows = { profile: profile[0], categories, tasks, focus, partnerships, partnerSettings, goals, progress, reactions, invites, notifications, messages, proposals };
  saveFile(exportFileName(now), JSON.stringify(buildExport(rows, userId, now), null, 2));
}

function saveFile(name: string, json: string) {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  // Later, because some browsers start reading the file after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Deletes the account for good. `proof` is the password, or the email for people who only use Google;
 * the server checks it. Then this device forgets the account and shows Sign in.
 */
export async function deleteAccount(proof: string): Promise<AuthResult> {
  const res = await post("/api/account/delete", { proof });
  if ("error" in res) return res;
  // The account is gone, so nothing below may stop the person from leaving.
  await stopPush();
  await browserClient().auth.signOut({ scope: "local" }).catch(() => {});
  forgetPlanner();
  document.cookie = `${ONBOARDED_COOKIE}=; path=/; max-age=0`;
  go("/sign-in");
  return {};
}
