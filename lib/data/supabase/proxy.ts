import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "../database.types";
import { routeFor } from "../auth-rules";
import { ONBOARDED_COOKIE } from "./proxy-cookie";

/**
 * Runs before every page: refreshes the sign-in session cookie, then sends the visitor to
 * Sign in or Welcome when they shouldn't see the page they asked for (rules in auth-rules.ts).
 */
export async function guard(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getClaims checks the token's signature (and refreshes an expired session).
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  let onboarded = false;
  let rememberOnboarded = false;
  if (userId) {
    if (request.cookies.get(ONBOARDED_COOKIE)?.value === userId) {
      onboarded = true;
    } else {
      const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", userId).maybeSingle();
      onboarded = Boolean(profile?.onboarded_at);
      rememberOnboarded = onboarded;
    }
  }

  const { pathname, search } = request.nextUrl;
  const to = routeFor(
    pathname + search,
    { signedIn: Boolean(userId), onboarded },
    { devPagesOpen: process.env.NODE_ENV === "development" },
  );

  if (to) {
    const redirect = NextResponse.redirect(new URL(to, request.url));
    // Keep any refreshed session cookies.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    response = redirect;
  }
  if (rememberOnboarded && userId) {
    response.cookies.set(ONBOARDED_COOKIE, userId, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  }
  return response;
}
