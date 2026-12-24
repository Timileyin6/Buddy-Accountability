import type { NextRequest } from "next/server";
import { guard } from "@/lib/data/supabase/proxy";

/** Protects every page: see lib/data/supabase/proxy.ts and the rules in lib/data/auth-rules.ts. */
export function proxy(request: NextRequest) {
  return guard(request);
}

export const config = {
  matcher: [
    // Everything except Next's own files, the app manifest and images/icons.
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|ico|webp|txt|xml)$).*)",
  ],
};
