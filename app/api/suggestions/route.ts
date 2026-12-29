import type { NextRequest } from "next/server";
import { FriendlyError, planFromSuggestion, session } from "@/lib/data/assistant-server";
import { planRequest } from "@/lib/data/suggestion-plans";

/** A suggestion's button on Profile. Replies with the saved message and its plan. */
export async function POST(request: NextRequest) {
  const s = await session();
  if (!s) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const body = planRequest.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Something went wrong. Please try again." }, { status: 400 });
  try {
    return Response.json({ messages: await planFromSuggestion(s, body.data) });
  } catch (e) {
    if (e instanceof FriendlyError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
