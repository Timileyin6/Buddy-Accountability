import "server-only";

/**
 * The planning assistant's server side: reads the signed-in user's own data, asks the AI
 * (lib/ai), and saves the reply. Tasks are read as the user, so RLS applies. The AI tables are
 * written with the secret key, because the app itself isn't allowed to write them.
 */
import { createClient } from "@supabase/supabase-js";
import { answer } from "@/lib/ai/assistant";
import { checkChanges, type Change, type OwnTask } from "@/lib/ai/check";
import { freeTime, freeTimeReply, type Hours } from "@/lib/ai/free-time";
import { habitSummary } from "@/lib/ai/habits";
import { AiBusyError, chatWithTools } from "@/lib/ai/provider";
import { addDaysTo, startOfDate, toLocal } from "@/lib/ai/zoned";
import { FIND_FREE_TIME, type MessageRow } from "./chat";
import type { Database, Json } from "./db";
import { NO_CATEGORY, type CategoryRow, type ProfileRow } from "./rows";
import { planSuggestion, type PlanRequest } from "./suggestion-plans";
import { AHEAD_DAYS } from "./suggestions";
import { serverClient } from "./supabase/server";

/** Messages to the AI per person per day (UTC). The free plan's 100 requests a day are shared by everyone. */
const DAILY_LIMIT = 10;
const HISTORY = 6;
const HISTORY_CHARS = 500;

type UserClient = Awaited<ReturnType<typeof serverClient>>;
export type Session = { supabase: UserClient; userId: string };

/** An error whose message is meant for the user. */
export class FriendlyError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The signed-in user, or null. */
export async function session(): Promise<Session | null> {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

function adminClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error || res.data === null) throw new Error(res.error?.message ?? "No data");
  return res.data;
}

type Me = { profile: ProfileRow; categories: CategoryRow[]; hours: Hours };

async function loadMe({ supabase, userId }: Session): Promise<Me> {
  const [profile, categories] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("categories").select("*").order("position"),
  ]);
  const p = must(profile);
  return {
    profile: p,
    categories: must(categories),
    hours: { tz: p.timezone, workStart: p.work_start.slice(0, 5), workEnd: p.work_end.slice(0, 5), buffer: p.auto_buffer },
  };
}

/** The user's own task occurrences overlapping [from, to), in time order. Dates come from expand_tasks. */
async function loadOwnTasks({ supabase, userId }: Session, categories: CategoryRow[], from: Date, to: Date): Promise<(OwnTask & { categoryId: string | null })[]> {
  const occs = must(await supabase.rpc("expand_tasks", { owner: userId, from_ts: from.toISOString(), to_ts: to.toISOString() }));
  if (occs.length === 0) return [];
  const rows = must(await supabase.from("tasks").select("id, title, category_id, is_private, repeat_freq"));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return occs
    .flatMap((o) => {
      const r = byId.get(o.task_id);
      if (!r) return [];
      return [
        {
          taskId: r.id,
          occurrenceDate: o.occurrence_date,
          repeating: r.repeat_freq !== "none",
          title: r.title,
          categoryId: r.category_id,
          color: categories.find((c) => c.id === r.category_id)?.color ?? NO_CATEGORY.color,
          isPrivate: r.is_private,
          done: o.status === "done",
          start: new Date(o.start_at),
          end: new Date(o.end_at),
        },
      ];
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** What the model sees of an earlier message. A plan is written out, so "make it later" makes sense. */
function historyText(m: MessageRow, tz: string): string {
  const plan = m.ai_proposals[0];
  if (!plan) return m.content.slice(0, HISTORY_CHARS);
  const items = (plan.changes as unknown as Change[]).map(
    (c) => `${c.type} ${c.is_private ? "Busy" : c.title} ${toLocal(new Date(c.start_at), tz)} to ${toLocal(new Date(c.end_at), tz).slice(11)}`,
  );
  const state = plan.status === "kept" ? "the user kept it" : plan.status === "undone" ? "the user undid it" : "not decided yet";
  return `Proposed plan (${state}): ${items.join("; ")}`.slice(0, HISTORY_CHARS * 2);
}

const MESSAGE_COLUMNS = "id, role, content, created_at, ai_proposals(id, status, changes)";

/**
 * Answers one message and saves both. Returns the two saved rows; the browser turns them into
 * bubbles, because only it knows the timezone to show times in.
 */
export async function sendToAssistant(s: Session, message: string): Promise<MessageRow[]> {
  const me = await loadMe(s);
  const { profile, categories, hours } = me;
  const now = new Date();
  const admin = adminClient();
  const load = (from: Date, to: Date) => loadOwnTasks(s, categories, from, to);

  let reply: { text: string; changes: Change[] | null };
  if (message.toLowerCase() === FIND_FREE_TIME.toLowerCase()) {
    // Answered in code: exact, instant, and it uses none of the AI's free requests.
    const today = toLocal(now, hours.tz).slice(0, 10);
    const last = addDaysTo(today, 6);
    const tasks = await load(startOfDate(today, hours.tz), startOfDate(addDaysTo(last, 1), hours.tz));
    reply = { text: freeTimeReply(freeTime(tasks.filter((t) => !t.done), today, last, 30, hours, now), hours), changes: null };
  } else {
    if (!must(await admin.rpc("take_ai_message", { p_user: s.userId, p_limit: DAILY_LIMIT }))) {
      throw new FriendlyError(`You've used today's ${DAILY_LIMIT} messages. You can send more tomorrow.`, 429);
    }
    try {
      const [recent, habits] = await Promise.all([
        s.supabase.from("ai_messages").select(MESSAGE_COLUMNS).order("created_at", { ascending: false }).limit(HISTORY),
        profile.ai_learning ? loadHabits(load, categories, hours.tz, now) : "",
      ]);
      reply = await answer(
        {
          message,
          history: must(recent)
            .reverse()
            .map((m) => ({ role: m.role === "user" ? "user" : "assistant", text: historyText(m, hours.tz) })),
          now,
          hours,
          defaultMinutes: profile.default_task_minutes,
          categories,
          habits,
        },
        { chat: chatWithTools, loadTasks: load, newId: () => crypto.randomUUID() },
      );
    } catch (e) {
      // No answer, so the message doesn't count.
      await admin.rpc("return_ai_message", { p_user: s.userId });
      if (e instanceof AiBusyError) {
        throw new FriendlyError(
          e.retryAfter > 120
            ? "The assistant has had a busy day. Try again later."
            : "The assistant is busy. Try again in a minute.",
          429,
        );
      }
      console.error("Assistant failed:", e instanceof Error ? e.message : e);
      throw new FriendlyError("The assistant isn't available right now. Try again in a minute.", 503);
    }
  }

  return saveReply(s, message, reply.text, reply.changes);
}

/** Saves a message, its reply and the plan (if any), and returns the two saved rows. */
async function saveReply(s: Session, message: string, reply: string, changes: Change[] | null): Promise<MessageRow[]> {
  const [ids] = must(
    await adminClient().rpc("save_ai_reply", {
      p_user: s.userId,
      p_message: message,
      p_reply: reply,
      p_changes: (changes ?? undefined) as Json | undefined,
    }),
  );
  return must(await s.supabase.from("ai_messages").select(MESSAGE_COLUMNS).in("id", [ids.message_id, ids.reply_id]).order("created_at"));
}

/**
 * A suggestion's button on Profile. The plan is worked out in code, so it uses no AI and doesn't
 * count as a message. It lands in the chat, where Keep and Undo work as for any plan.
 */
export async function planFromSuggestion(s: Session, request: PlanRequest): Promise<MessageRow[]> {
  const { categories, hours } = await loadMe(s);
  const now = new Date();
  const today = toLocal(now, hours.tz).slice(0, 10);
  const tasks = await loadOwnTasks(s, categories, startOfDate(today, hours.tz), startOfDate(addDaysTo(today, AHEAD_DAYS + 1), hours.tz));
  const last = startOfDate(addDaysTo(today, AHEAD_DAYS), hours.tz);
  const changes = planSuggestion(request, { tasks, now, hours, until: last });
  if (changes.length === 0) {
    throw new FriendlyError(`There's no free time that fits in the next ${AHEAD_DAYS} days, so nothing was changed.`, 409);
  }
  // Working hours and the buffer are already part of the plan; this makes sure nothing clashes.
  const { problems } = checkChanges(changes, { now, hours, existing: tasks, allowed: { overlap: false, anyTime: true } });
  if (problems.length) throw new Error(`Suggestion plan refused: ${problems.length} problems`);

  // Task names stay out of this text: the AI can see it later, and a task may be private.
  const category = "categoryId" in request ? categories.find((c) => c.id === request.categoryId)?.name : undefined;
  const message =
    request.type === "longer" ? `Plan more time for ${category}` : category ? `Reschedule ${category}` : `Try ${request.window === "morning" ? "mornings" : "afternoons"}`;
  return saveReply(s, message, "Here's a plan:", changes);
}

/** Finished tasks of the last 4 weeks, as "Health: usually starts around 17:00". Private tasks are left out. */
async function loadHabits(load: (from: Date, to: Date) => ReturnType<typeof loadOwnTasks>, categories: CategoryRow[], tz: string, now: Date) {
  const tasks = await load(new Date(now.getTime() - 28 * 86_400_000), now);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const done = tasks.flatMap((t) => {
    const category = t.categoryId && names.get(t.categoryId);
    return t.done && !t.isPrivate && category ? [{ category, start: t.start }] : [];
  });
  return habitSummary(done, tz);
}

export type Decision = { status: "kept" | "undone"; message?: string };

const OUT_OF_DATE = "Your calendar has changed since this plan was made, so it no longer fits. Ask me for a new one.";

/** Keep: checks the plan again against the calendar as it is now, then applies all of it or nothing. */
export async function keepPlan(s: Session, id: string): Promise<Decision> {
  const plan = must(await s.supabase.from("ai_proposals").select("changes, status").eq("id", id).limit(1))[0];
  if (!plan || plan.status !== "pending") throw new FriendlyError("This plan was already kept or undone.", 409);
  const changes = plan.changes as unknown as Change[];
  const { categories, hours } = await loadMe(s);
  const now = new Date();

  if (changes.some((c) => new Date(c.start_at) < now)) {
    throw new FriendlyError("Part of this plan is already in the past. Ask me for a new one.", 409);
  }
  const ms = changes.flatMap((c) => [Date.parse(c.start_at), Date.parse(c.end_at)]);
  const existing = await loadOwnTasks(s, categories, new Date(Math.min(...ms)), new Date(Math.max(...ms)));
  // Hours and the buffer were agreed when the plan was shown; only real clashes stop it now.
  const { problems } = checkChanges(changes, { now, hours, existing, allowed: { overlap: changes[0].overlap_ok, anyTime: true } });
  if (problems.length) throw new FriendlyError(OUT_OF_DATE, 409);

  const result = must(await adminClient().rpc("keep_ai_proposal", { p_user: s.userId, p_id: id }));
  if (result === "changed") throw new FriendlyError(OUT_OF_DATE, 409);
  if (result !== "kept") throw new FriendlyError("This plan was already kept or undone.", 409);
  return { status: "kept" };
}

/** Undo, before or after Keep: puts the calendar back, except tasks the user has changed since. */
export async function undoPlan(s: Session, id: string): Promise<Decision> {
  const left = must(await adminClient().rpc("undo_ai_proposal", { p_user: s.userId, p_id: id }));
  if (left < 0) throw new FriendlyError("This plan was already undone.", 409);
  if (left === 0) return { status: "undone" };
  return {
    status: "undone",
    message: `Undone, except ${left === 1 ? "one task" : `${left} tasks`} you've changed since. I left ${left === 1 ? "it" : "them"} as you set ${left === 1 ? "it" : "them"}.`,
  };
}
