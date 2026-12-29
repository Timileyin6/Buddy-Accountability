import "server-only";

/**
 * The ONLY file that knows which AI company Buddy uses. The rest of the app calls
 * `chatWithTools`. To switch provider, change this file (and the key in .env.local).
 *
 * Today: Groq's free plan, through its OpenAI-compatible API. Each model has its own free
 * limits (100 requests a day, shared by all of Buddy's users), so when the first model is at
 * its limit the second one is tried.
 */

export type ToolSpec = { name: string; description: string; /** JSON Schema */ parameters: Record<string, unknown> };
/** `args` is the text the model wrote: it may not even be valid JSON, so always check it. */
export type ToolCall = { id: string; name: string; args: string };
export type ChatTurn =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; toolCalls?: ToolCall[] }
  | { role: "tool"; callId: string; text: string };
export type ChatReply = { text: string; toolCalls: ToolCall[] };

/** Every model is at its limit. `retryAfter`: seconds until one is free again. */
export class AiBusyError extends Error {
  constructor(readonly retryAfter: number) {
    super("AI rate limit reached");
  }
}
/** Anything else that went wrong with the provider. */
export class AiUnavailableError extends Error {}

const URL = "https://api.groq.com/openai/v1/chat/completions";
const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
/** Counts towards the tokens-per-minute limit (8,000) even when unused, so it is kept small. */
const MAX_REPLY_TOKENS = 1600;
const TIMEOUT_MS = 20_000;

type GroqReply = {
  choices?: { message?: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] } }[];
};

export async function chatWithTools(input: { system: string; turns: ChatTurn[]; tools: ToolSpec[] }): Promise<ChatReply> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiUnavailableError("GROQ_API_KEY is missing");

  const body = {
    messages: [{ role: "system", content: input.system }, ...input.turns.map(toGroq)],
    tools: input.tools.map((t) => ({ type: "function", function: t })),
    reasoning_effort: "low",
    max_completion_tokens: MAX_REPLY_TOKENS,
  };

  const waits: number[] = [];
  let problem = "";
  for (const model of MODELS) {
    let res: Response;
    try {
      res = await fetch(URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, ...body }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const message = ((await res.json()) as GroqReply).choices?.[0]?.message;
        return {
          text: message?.content ?? "",
          toolCalls: (message?.tool_calls ?? []).map((c) => ({ id: c.id, name: c.function.name, args: c.function.arguments })),
        };
      }
    } catch (e) {
      problem = e instanceof Error ? e.name : "network error";
      continue;
    }
    if (res.status === 429) waits.push(Number(res.headers.get("retry-after")) || 60);
    // Never log the reply itself: it can quote the user's message.
    else problem = `status ${res.status}`;
    // A wrong key fails the same way for every model.
    if (res.status === 401 || res.status === 403) break;
  }
  if (waits.length) throw new AiBusyError(Math.min(...waits));
  throw new AiUnavailableError(problem);
}

function toGroq(t: ChatTurn) {
  if (t.role === "tool") return { role: "tool", tool_call_id: t.callId, content: t.text };
  if (t.role === "assistant" && t.toolCalls?.length) {
    return {
      role: "assistant",
      content: t.text || null,
      tool_calls: t.toolCalls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: c.args } })),
    };
  }
  return { role: t.role, content: t.text };
}
