import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../database.types";

const OPTIONS = { auth: { persistSession: false, autoRefreshToken: false } };

/** Supabase with the SECRET key: skips RLS, so only for server code that has checked who is asking. */
export function adminClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, OPTIONS);
}

/** A client nobody is signed in to and that remembers nothing, for checking a password. */
export function passwordCheckClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    OPTIONS,
  );
}
