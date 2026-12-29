import type { NextRequest } from "next/server";
import { z } from "zod";
import { changeOwnEmail } from "@/lib/data/account-server";
import { FriendlyError, session } from "@/lib/data/assistant-server";

const Body = z.object({ email: z.email().max(254), password: z.string().min(1).max(200) });

/** Settings → Email. `changed: false` means Supabase must send a confirmation link instead. */
export async function POST(request: NextRequest) {
  const s = await session();
  if (!s) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Please enter a valid email." }, { status: 400 });
  try {
    return Response.json({ changed: await changeOwnEmail(s, body.data.email, body.data.password) });
  } catch (e) {
    if (e instanceof FriendlyError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Couldn't change your email. Please try again." }, { status: 500 });
  }
}
