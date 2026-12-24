import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/data/auth-rules";
import { serverClient } from "@/lib/data/supabase/server";

/**
 * Google sign-in, confirmation emails and password-reset links come back here with a one-time
 * `code`. Swap it for a session, then continue to `next`; the proxy sends new accounts to Welcome.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await serverClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
  }

  // Cancelled at Google, an old link, or a link opened in a different browser.
  const reason = searchParams.get("error") === "access_denied" ? "cancelled" : "link";
  return NextResponse.redirect(new URL(`/sign-in?error=${reason}`, request.url));
}
