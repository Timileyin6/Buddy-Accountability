/** The planning assistant from the browser: saved chat, sending a message, Keep and Undo. */
import type { MessageRow } from "./chat";
import type { PlanRequest } from "./suggestion-plans";
import { browserClient } from "./supabase/browser";

const NOT_REACHED = "Can't reach the assistant. Check your connection and try again.";
/** Messages shown when the chat opens */
const SHOWN = 50;

/** The latest saved messages, oldest first. */
export async function loadChat(): Promise<MessageRow[]> {
  const { data, error } = await browserClient()
    .from("ai_messages")
    .select("id, role, content, created_at, ai_proposals(id, status, changes)")
    .order("created_at", { ascending: false })
    .limit(SHOWN);
  if (error) {
    console.error(error);
    throw new Error("Couldn't load your chat. Check your connection and reload the page.");
  }
  return data.reverse();
}

/** Throws an Error with a message for the user when it didn't work. */
async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    data = await res.json();
  } catch {
    // No connection, or signed out (the answer is then the Sign in page, not JSON).
    throw new Error(NOT_REACHED);
  }
  if (!res.ok) throw new Error((data as { error?: string }).error ?? NOT_REACHED);
  return data as T;
}

/** Sends a message. Returns it and the answer, as saved. */
export async function askAssistant(message: string): Promise<MessageRow[]> {
  return (await post<{ messages: MessageRow[] }>("/api/assistant", { message })).messages;
}

/** A suggestion's button on Profile: the plan it makes (no AI), saved in the chat. */
export async function askForPlan(request: PlanRequest): Promise<MessageRow[]> {
  return (await post<{ messages: MessageRow[] }>("/api/suggestions", request)).messages;
}

export function decidePlan(proposalId: string, action: "keep" | "undo"): Promise<{ status: "kept" | "undone"; message?: string }> {
  return post(`/api/assistant/proposals/${proposalId}`, { action });
}
