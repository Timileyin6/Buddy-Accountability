/**
 * Sign-in rules with no Supabase or browser code, so they can be unit-tested:
 * friendly error wording, form checks, and which page a visitor may see.
 */

export const MIN_PASSWORD = 8;

/** The parts of a Supabase AuthError we look at. */
export type AuthErrorLike = { code?: string; status?: number; name?: string; message?: string } | null | undefined;

/** Turns a Supabase sign-in error into a short, plain message for the form. */
export function friendlyAuthError(err: AuthErrorLike): string {
  if (!err) return "Something went wrong. Please try again.";
  const code = err.code ?? "";
  const msg = (err.message ?? "").toLowerCase();

  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) {
    return "That email or password isn't right.";
  }
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) {
    return "There's already an account with this email. Try signing in.";
  }
  if (code === "weak_password" || msg.includes("password should be")) {
    return `Password needs at least ${MIN_PASSWORD} characters.`;
  }
  if (code === "same_password") return "Choose a password you haven't used before.";
  if (code === "email_address_invalid" || msg.includes("invalid format")) return "Please enter a valid email.";
  if (code === "email_not_confirmed") return "Please confirm your email first. Check your inbox for the link.";
  if (code === "over_email_send_rate_limit") return "Too many emails sent. Wait a few minutes and try again.";
  if (code === "over_request_rate_limit" || err.status === 429) return "Too many tries. Wait a minute and try again.";
  if (code === "signup_disabled") return "New accounts can't be created right now.";
  if (err.name === "AuthRetryableFetchError" || err.status === 0 || msg.includes("failed to fetch")) {
    return "Can't reach the server. Check your connection.";
  }
  return "Something went wrong. Please try again.";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Checks the form before anything is sent. Returns the message to show, or null if it's fine. */
export function checkAuthForm(
  mode: "in" | "up",
  { name = "", email, password }: { name?: string; email: string; password: string },
): string | null {
  if (mode === "up" && !name.trim()) return "Please enter your name.";
  if (!EMAIL.test(email.trim())) return "Please enter a valid email.";
  if (!password) return "Please enter your password.";
  if (mode === "up") return checkNewPassword(password);
  return null;
}

export function checkNewPassword(password: string): string | null {
  return password.length < MIN_PASSWORD ? `Password needs at least ${MIN_PASSWORD} characters.` : null;
}

/** False for people who only sign in with Google: they have no password to type. */
export function hasPassword(user: { identities?: { provider: string }[] | null }): boolean {
  return user.identities?.some((i) => i.provider === "email") ?? false;
}

/** Only same-site paths like "/calendar" are allowed as a place to return to. */
export function safeNext(next: string | null | undefined): string {
  if (!next?.startsWith("/")) return "/";
  // Read it the way a browser does: "//site", "/\\site" and "/<tab>/site" all lead to another site.
  const here = "https://buddy.invalid";
  return URL.canParse(next, here) && new URL(next, here).origin === here ? next : "/";
}

/** Pages for signed-out visitors only (a signed-in visitor is sent Home). */
const SIGNED_OUT_ONLY = ["/sign-in", "/forgot-password"];
/** Pages anyone may open: the sign-in callback. */
const OPEN = ["/auth/"];
/** Pages a new user may open before finishing Welcome. */
const BEFORE_WELCOME = ["/welcome", "/reset-password"];

const matches = (path: string, list: string[]) =>
  list.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(`${p}/`)));

/**
 * Where a visitor should be sent instead of `path`, or null to let them through.
 * `path` includes the query string (it is kept so they come back to the same place).
 */
export function routeFor(
  path: string,
  user: { signedIn: boolean; onboarded: boolean },
  opts: { devPagesOpen?: boolean } = {},
): string | null {
  const pathname = path.split("?")[0];
  if (matches(pathname, OPEN)) return null;
  if (opts.devPagesOpen && matches(pathname, ["/dev"])) return null;

  const withNext = (to: string) => (pathname === "/" ? to : `${to}?next=${encodeURIComponent(path)}`);

  if (!user.signedIn) return matches(pathname, SIGNED_OUT_ONLY) ? null : withNext("/sign-in");
  if (matches(pathname, SIGNED_OUT_ONLY)) return "/";
  if (!user.onboarded) return matches(pathname, BEFORE_WELCOME) ? null : withNext("/welcome");
  if (matches(pathname, ["/welcome"])) return "/";
  return null;
}
