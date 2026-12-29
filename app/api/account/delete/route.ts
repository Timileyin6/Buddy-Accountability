import type { NextRequest } from "next/server";
import { z } from "zod";
import { deleteOwnAccount } from "@/lib/data/account-server";
import { FriendlyError, session } from "@/lib/data/assistant-server";

const Body = z.object({ proof: z.string().min(1).max(200) });

/** Settings → Delete account. Only ever deletes the signed-in user, once their password (or email) is checked. */
export async function POST(request: NextRequest) {
  const s = await session();
  if (!s) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Please fill in the box to confirm." }, { status: 400 });
  try {
    await deleteOwnAccount(s, body.data.proof);
    return Response.json({ deleted: true });
  } catch (e) {
    if (e instanceof FriendlyError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Couldn't delete your account. Nothing was removed. Please try again." }, { status: 500 });
  }
}
