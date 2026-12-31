import { createBrowserClient } from "@supabase/ssr";
import type { RealtimeClient } from "@supabase/realtime-js";
import type { Database } from "../database.types";
import type { RealtimeClient as LightRealtime } from "./light/realtime";

let client: ReturnType<typeof createBrowserClient<Database>> | undefined;

/** The Supabase client for the browser. The session lives in a cookie so the server can read it too. */
export function browserClient() {
  client ??= createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  return client;
}

/** Live updates, downloaded when first asked for (light/realtime.ts takes their place until then). */
export async function liveClient(): Promise<RealtimeClient> {
  const live = browserClient().realtime as RealtimeClient | LightRealtime;
  return "load" in live ? live.load() : live;
}
