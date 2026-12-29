import type { NextRequest } from "next/server";
import { z } from "zod";
import { MAX_MESSAGE } from "@/lib/data/chat";
import { FriendlyError, sendToAssistant, session } from "@/lib/data/assistant-server";

/** Asking the AI can take several rounds. */
export const maxDuration = 60;

const Body = z.object({ message: z.string().trim().min(1).max(MAX_MESSAGE) });

/** Sends one message to the planning assistant. Replies with the saved message and answer. */
export async function POST(request: NextRequest) {
  const s = await session();
  if (!s) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: `Write a message of up to ${MAX_MESSAGE} characters.` }, { status: 400 });
  try {
    return Response.json({ messages: await sendToAssistant(s, body.data.message) });
  } catch (e) {
    if (e instanceof FriendlyError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
