import type { NextRequest } from "next/server";
import { z } from "zod";
import { FriendlyError, keepPlan, session, undoPlan } from "@/lib/data/assistant-server";

const Body = z.object({ action: z.enum(["keep", "undo"]) });

/** Keep or Undo under a plan. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/assistant/proposals/[id]">) {
  const s = await session();
  if (!s) return Response.json({ error: "Please sign in again." }, { status: 401 });
  const id = z.uuid().safeParse((await ctx.params).id);
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return Response.json({ error: "Something went wrong. Please try again." }, { status: 400 });
  try {
    return Response.json(await (body.data.action === "keep" ? keepPlan(s, id.data) : undoPlan(s, id.data)));
  } catch (e) {
    if (e instanceof FriendlyError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
