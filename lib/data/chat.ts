/** Turns saved assistant messages into what the chat shows. Pure functions, used by the browser and the server. */
import { format, startOfDay } from "date-fns";
import type { Change } from "@/lib/ai/check";
import type { Json } from "./db";
import { rangeLabel } from "./format";
import type { ChatMessage } from "./types";

/** This chip is answered without the AI (lib/data/assistant-server.ts). */
export const FIND_FREE_TIME = "Find free time";
export const MAX_MESSAGE = 500;

export type MessageRow = {
  id: string;
  role: string;
  content: string;
  created_at: string;
  ai_proposals: { id: string; status: string; changes: Json }[];
};

/**
 * "Wed 9:00 – 10:30", as in the design. A plan more than a week away also gets its date, and
 * times outside 8 AM – 8 PM get AM or PM, so nothing can be misread.
 */
export function planWhen(start: Date, end: Date, now: Date): string {
  const days = (startOfDay(start).getTime() - startOfDay(now).getTime()) / 86_400_000;
  const day = format(start, days > -1 && days < 6.5 ? "EEE" : "EEE d MMM");
  const daytime = start.getHours() >= 8 && start.getHours() < 20;
  return `${day} ${daytime ? `${format(start, "h:mm")} – ${format(end, "h:mm")}` : rangeLabel(start, end)}`;
}

export function toChatMessages(rows: MessageRow[], now: Date): ChatMessage[] {
  return rows.flatMap((m): ChatMessage[] => {
    if (m.role === "user") return [{ id: m.id, from: "user", text: m.content }];
    if (m.role !== "assistant") return [];
    const plan = m.ai_proposals[0];
    if (!plan) return [{ id: m.id, from: "assistant", text: m.content }];
    return [
      {
        id: m.id,
        from: "assistant",
        text: m.content,
        proposal: {
          id: plan.id,
          status: plan.status as "pending" | "kept" | "undone",
          items: (plan.changes as unknown as Change[]).map((c) => ({
            when: planWhen(new Date(c.start_at), new Date(c.end_at), now),
            title: c.type === "move" ? `${c.title} (moved)` : c.title,
            color: c.color,
          })),
        },
      },
    ];
  });
}
