"use client";

/**
 * The app's data, held in the browser and shared by every screen through the hooks below.
 *
 * Tasks, categories and settings are real (Phase 7): loaded from Supabase through lib/data/tasks.ts.
 * Each change shows at once (optimistic), is saved, then the tasks are reloaded from the database
 * so repeating tasks always come from expand_tasks. If saving fails, the reload puts things back
 * and `useSaveError` gives a message to show.
 *
 * Partners are real (Phase 10): loaded through the get_partner_* functions (partners-db.ts),
 * and loaded again whenever Realtime says something changed.
 *
 * Notifications are real (Phase 11): loaded from the database and again whenever Realtime says
 * a new one arrived. Push on this device is started here too (lib/data/push.ts).
 *
 * The assistant chat is real (Phase 12): saved messages load here; new ones and Keep / Undo go through
 * the server (lib/data/assistant.ts), which checks every plan.
 *
 * Changes made on your other devices show too: Realtime says when your tasks or categories changed, and
 * everything loads again when you come back to the app (phones stop Realtime in the background).
 *
 * Your last planner is remembered on this device (saved-planner.ts) and shown while the real one loads.
 */
import { addDays, format, startOfDay } from "date-fns";
import { monthKeys, monthRuns } from "./calendar";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { OccurrenceRow } from "./db";
import * as assistant from "./assistant";
import { toChatMessages } from "./chat";
import { toAppNotifications, type NotificationRow } from "./notifications";
import * as notificationsDb from "./notifications-db";
import { askForPush, startPush } from "./push";
import * as partnersDb from "./partners-db";
import { buildActivity, reactionTask, type ActivityRow } from "./partners";
import {
  countByCategory,
  DEFAULT_SETTINGS,
  deviceTimezone,
  mergeOccs,
  occurrenceKey,
  parseOccurrenceKey,
  profilePatch,
  settingsFromProfile,
  timezoneToSave,
  toTaskViews,
  type TaskRowWithSteps,
} from "./rows";
import { nextFreeSlot, QUICK_START } from "./schedule";
import type { PlanRequest } from "./suggestion-plans";
import { HISTORY_DAYS, type FocusTotals } from "./suggestions";
import { planAdd, planDelete, planEdit, planExtend, planSetDone, ruleColumns, sameRule, type Write } from "./task-plans";
import { downloadMyData } from "./account";
import { forgetPlanner, readPlanner, savePlanner } from "./saved-planner";
import * as db from "./tasks";
import type { SessionRow } from "@/lib/utils/focus-session";
import type {
  ActivityItem,
  AppNotification,
  Category,
  InviteInfo,
  ChatMessage,
  EditScope,
  Partner,
  Settings,
  ShareLevel,
  Streak,
  TaskEdit,
  TaskView,
} from "./types";

type Status = "loading" | "ready" | "signed-out" | "error";
/** Something loaded separately from the tasks (partners, notifications, the chat, more months). */
export type LoadStatus = "loading" | "ready" | "error";

type State = {
  status: Status;
  /** "running" / "failed": what shows is the planner remembered on this device, not yet the real one */
  refresh: "done" | "running" | "failed";
  userId: string | null;
  /** False for people who only sign in with Google */
  hasPassword: boolean;
  settings: Settings;
  categories: Category[];
  /** Task rows by id, with their steps */
  rows: Record<string, TaskRowWithSteps>;
  /** Occurrences from expand_tasks for the loaded days */
  occs: OccurrenceRow[];
  /** Months ("2026-12") whose tasks are in `occs` */
  months: string[];
  /** Months that couldn't be loaded (Try again loads them) */
  failedMonths: string[];
  /** Saves still running; the tasks are reloaded when the last one finishes */
  pending: number;
  /** Focus session saves still running (they change no tasks, so nothing is reloaded after) */
  focusPending: number;
  /** The last failed save or load, for the message at the bottom of the screen */
  error: string | null;
  /** Quick start label → id of the task it added (this visit only) */
  quick: Record<string, string>;
  /** Categories unticked under "Show categories" (desktop Calendar), kept while the app is open */
  hiddenCategories: string[];

  /** Partners (Phase 10) */
  partners: Partner[];
  partnersStatus: LoadStatus;
  activity: ActivityRow[];
  /** Your invite code, once loaded */
  inviteCode: string | null;
  /** Partner saves still running */
  partnersPending: number;

  /** Notifications (Phase 11), as stored */
  notifications: NotificationRow[];
  notificationsStatus: LoadStatus;
  /** Notification saves still running */
  notificationsPending: number;

  /** The planning assistant's conversation (Phase 12) */
  chat: ChatMessage[];
  chatStatus: LoadStatus;
  /** Waiting for the assistant's answer */
  chatWaiting: boolean;
  /** The message whose Keep or Undo is being saved */
  deciding: string | null;
};

const initialState: State = {
  status: "loading",
  refresh: "done",
  userId: null,
  hasPassword: true,
  settings: DEFAULT_SETTINGS,
  categories: [],
  rows: {},
  occs: [],
  months: [],
  failedMonths: [],
  pending: 0,
  focusPending: 0,
  error: null,
  quick: {},
  hiddenCategories: [],
  partners: [],
  partnersStatus: "loading",
  activity: [],
  inviteCode: null,
  partnersPending: 0,
  notifications: [],
  notificationsStatus: "loading",
  notificationsPending: 0,
  chat: [],
  chatStatus: "loading",
  chatWaiting: false,
  deciding: null,
};

/**
 * The months loaded when the app opens: those touching 30 days back to 60 days ahead (Home,
 * search and Quick start use these). The calendar loads more months as you move around it.
 */
function firstMonths(now = new Date()): string[] {
  const today = startOfDay(now);
  return monthKeys(addDays(today, -30), addDays(today, 61));
}

const localDay = (d: Date) => format(d, "yyyy-MM-dd");
const newId = () => crypto.randomUUID();

/** A full task row for a task just added, so it can show before the database answers. */
function draftRow(row: Extract<Write, { op: "insertTask" }>["row"]): TaskRowWithSteps {
  return {
    id: row.id,
    user_id: row.user_id,
    category_id: row.category_id ?? null,
    title: row.title,
    notes: row.notes ?? "",
    start_at: row.start_at,
    end_at: row.end_at,
    repeat_freq: row.repeat_freq ?? "none",
    repeat_interval: row.repeat_interval ?? 1,
    repeat_days: row.repeat_days ?? null,
    repeat_until: row.repeat_until ?? null,
    reminder_minutes: row.reminder_minutes ?? null,
    is_private: row.is_private ?? false,
    status: "todo",
    completed_at: null,
    created_at: new Date().toISOString(),
    task_steps: [],
  };
}

/* ---------- Leaving while saving ---------- */

const isSaving = (s: State) => s.pending > 0 || s.focusPending > 0 || s.partnersPending > 0 || s.notificationsPending > 0;

const warnBeforeLeaving = (e: BeforeUnloadEvent) => e.preventDefault();

/**
 * While something is being saved, leaving or reloading the page asks first, so a change tapped a
 * moment ago isn't lost. Switched by the store itself, not by a screen: screens come and go (and
 * draw a moment later), which left short gaps without the warning.
 */
function guardLeaving(on: boolean) {
  // <html data-saving> lets the end-to-end tests wait for saves to finish.
  if (on) {
    window.addEventListener("beforeunload", warnBeforeLeaving);
    document.documentElement.dataset.saving = "";
  } else {
    window.removeEventListener("beforeunload", warnBeforeLeaving);
    delete document.documentElement.dataset.saving;
  }
}

/* ---------- The store (one per DataProvider) ---------- */

function createStore() {
  let state = initialState;
  const listeners = new Set<() => void>();
  const get = () => state;
  const set = (fn: (s: State) => State) => {
    const was = isSaving(state);
    state = fn(state);
    if (isSaving(state) !== was) guardLeaving(!was);
    listeners.forEach((l) => l());
    void remember();
  };

  /** Keeps the planner on this device whenever it changed, once everything is saved. */
  let remembered: State | null = null;
  async function remember() {
    const s = state;
    if (s.status !== "ready" || s.refresh !== "done" || s.pending > 0 || !s.userId) return;
    const same = (["userId", "hasPassword", "settings", "categories", "rows", "occs", "months"] as const).every((k) => remembered?.[k] === s[k]);
    if (same) return;
    remembered = s;
    const { userId, hasPassword, settings, categories, rows, occs, months } = s;
    // Signed out meanwhile, perhaps in another tab: nothing may be left behind.
    if ((await db.sessionUserId().catch(() => null)) !== userId) return;
    savePlanner({ userId, timezone: deviceTimezone(), hasPassword, settings, categories, rows, occs, months });
  }

  /** Shows the planner remembered on this device, if there is one, until the real one has loaded. */
  function showRemembered(userId: string) {
    const saved = readPlanner(userId, deviceTimezone());
    if (!saved) return;
    const { hasPassword, settings, categories, rows, occs } = saved;
    // Only the months being loaded now: others would vanish again when the real planner arrives.
    const months = saved.months.filter((m) => loadedMonths.has(m));
    set((s) => ({ ...s, userId, hasPassword, settings, categories, rows, occs, months, status: "ready", refresh: "running" }));
  }
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };

  const fail = (e: unknown) =>
    set((s) => ({ ...s, error: e instanceof Error ? e.message : "Something went wrong. Please try again." }));

  /** Months whose tasks are in `state.occs`. */
  const loadedMonths = new Set<string>();
  /**
   * Loads run one at a time, in order, so a slower load can never overwrite a newer one or
   * drop a month another load just added.
   */
  let loads: Promise<unknown> = Promise.resolve();
  function serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = loads.then(fn);
    loads = run.catch(() => {});
    return run;
  }

  /** When the tasks were last asked for: a change signalled before that is already in the answer. */
  let tasksAskedAt = 0;

  /** Task rows and the occurrences of every loaded month. */
  async function fetchLoaded(userId: string): Promise<db.TaskData> {
    tasksAskedAt = Date.now();
    const parts = await Promise.all(monthRuns(loadedMonths).map((r) => db.loadTasks(userId, r.from, r.to)));
    return { rows: parts.at(-1)?.rows ?? {}, occs: mergeOccs(...parts.map((p) => p.occs)) };
  }

  /**
   * Changes made so far. A full load that started before a change was made may have read the old
   * value, so it isn't shown: everything is loaded again once the saves are done (`accountStale`).
   */
  let changes = 0;
  let accountStale = false;

  const loadAll = () => serial(() => loadAllNow());

  /**
   * Loads everything again behind what is on screen, for changes made on another device. A failure
   * says nothing: your tasks are still there, and coming back or going online tries again.
   */
  const refreshAll = () =>
    serial(async () => {
      if (state.status !== "ready") return;
      if (state.pending > 0) accountStale = true; // the last save to finish loads everything
      else await loadAllNow(1, true);
    });

  /** Several reasons often come together (visible and online; many tasks changed): load once after them. */
  let refreshTimer: ReturnType<typeof setTimeout> | undefined;
  let refreshWhole = false;
  function refreshSoon(what: "tasks" | "all") {
    const asked = Date.now();
    refreshWhole ||= what === "all";
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      const whole = refreshWhole;
      refreshWhole = false;
      if (whole) return void refreshAll();
      // This device's own save is signalled back too: the reload after it already has the change.
      if (state.pending === 0 && tasksAskedAt < asked) void reloadTasks(true);
    }, 400);
  }

  /** Loads again whenever the app is returned to or the connection comes back. Returns a stop function. */
  function watchReturn(): () => void {
    const back = () => {
      if (document.visibilityState === "visible" && state.status === "ready") refreshSoon("all");
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("pageshow", back);
    window.addEventListener("online", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("pageshow", back);
      window.removeEventListener("online", back);
      clearTimeout(refreshTimer);
    };
  }

  /** Loads everything; a failed load is tried once more (Supabase already repeats reads by itself). */
  async function loadAllNow(attempt = 1, quiet = false): Promise<void> {
    const before = changes;
    accountStale = false;
    try {
      // The tasks are asked for at the same time as the account, not after it: on a slow phone each
      // wait counts. The id comes from this device's saved session; RLS still decides what is sent.
      firstMonths().forEach((m) => loadedMonths.add(m));
      const sessionUser = await db.sessionUserId();
      if (sessionUser && state.status === "loading") showRemembered(sessionUser);
      else if (state.refresh === "failed") {
        set((s) => ({ ...s, refresh: "running", partnersStatus: "loading", notificationsStatus: "loading", chatStatus: "loading" }));
      }
      const early = sessionUser ? fetchLoaded(sessionUser) : null;
      early?.catch(() => {}); // reported below, where it is awaited
      const account = await db.loadAccount(sessionUser);
      if (!account) {
        forgetPlanner();
        return set((s) => ({ ...s, status: "signed-out" }));
      }
      // The database works out repeating tasks in the profile's timezone: keep it the device's.
      const tz = timezoneToSave(account.profile.timezone, deviceTimezone());
      let inOldTimezone = false;
      if (tz) {
        try {
          await db.saveProfile(account.userId, { timezone: tz });
          inOldTimezone = true; // the early tasks were worked out before this
        } catch {
          // Not fatal: times still show in the device's timezone. It is tried again next time.
        }
      }
      const tasks = early && sessionUser === account.userId && !inOldTimezone ? await early : await fetchLoaded(account.userId);
      if (changes !== before) {
        if (state.pending === 0) return loadAllNow(1, quiet);
        accountStale = true; // the last save to finish loads everything
        return;
      }
      set((s) => ({
        ...s,
        status: "ready",
        refresh: "done",
        userId: account.userId,
        hasPassword: account.hasPassword,
        settings: settingsFromProfile(account.profile),
        categories: account.categories.map((c) => ({ id: c.id, name: c.name, color: c.color })),
        rows: tasks.rows,
        occs: tasks.occs,
        months: [...loadedMonths],
      }));
      startPartners(account.userId);
      void loadNotificationsNow();
      void loadChatNow();
      void startPush(account.userId);
    } catch (e) {
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
        return loadAllNow(attempt + 1, quiet);
      }
      // First load: the whole page says so, with Try again (AppShell). Later: keep what is on
      // screen and show the message.
      if (state.refresh !== "done") refreshFailed(e);
      else if (state.status === "ready") {
        if (quiet) console.error(e);
        else fail(e);
      } else set((s) => ({ ...s, status: "error" }));
    }
  }

  /**
   * The remembered planner stays on screen, with the message. The parts that weren't remembered offer
   * Try again; that, the next save, or the connection coming back loads everything.
   */
  function refreshFailed(e: unknown) {
    const missing = [...loadedMonths].filter((m) => !state.months.includes(m));
    missing.forEach((m) => loadedMonths.delete(m));
    accountStale = true;
    set((s) => ({
      ...s,
      refresh: "failed",
      failedMonths: [...s.failedMonths, ...missing],
      partnersStatus: "error",
      notificationsStatus: "error",
      chatStatus: "error",
    }));
    fail(e);
    window.addEventListener("online", () => state.refresh === "failed" && void loadAll(), { once: true });
  }

  function retryAll() {
    set((s) => ({ ...s, status: "loading", refresh: "done", error: null }));
    void loadAll();
  }

  /* ----- Partners ----- */

  let live: ReturnType<typeof partnersDb.listenForChanges> | null = null;

  /** Loads partners, the activity feed and your invite code; starts listening for changes (once). */
  function startPartners(userId: string) {
    if (!live) {
      live = partnersDb.listenForChanges(userId, {
        partners: reloadPartners,
        partnerTasks: reloadPartners,
        notification: () => {
          reloadPartners();
          void loadNotificationsNow();
        },
        ownTasks: () => refreshSoon("tasks"),
        account: () => refreshSoon("all"),
      });
    }
    void loadPartnersNow();
  }

  let partnerLoads: Promise<unknown> = Promise.resolve();
  async function loadPartnersNow(): Promise<void> {
    const run = partnerLoads.then(async () => {
      try {
        const [partners, activity, inviteCode] = await Promise.all([
          partnersDb.loadPartners(),
          partnersDb.loadActivity(),
          partnersDb.loadMyInvite(),
        ]);
        // A save that started while loading loads again when it ends.
        if (state.partnersPending > 0) return;
        set((s) => ({ ...s, partners, activity, inviteCode, partnersStatus: "ready" }));
        live?.setPartners(partners.map((p) => p.id));
      } catch (e) {
        if (state.partnersStatus === "ready") fail(e);
        else set((s) => ({ ...s, partnersStatus: "error" }));
      }
    });
    partnerLoads = run.catch(() => {});
    return run;
  }

  /* ----- Planning assistant ----- */

  async function loadChatNow(): Promise<void> {
    try {
      const saved = toChatMessages(await assistant.loadChat(), new Date());
      // Loaded again while a message waits for its answer: it would show twice, so keep what is there.
      if (state.chatWaiting && state.chatStatus === "ready") return;
      // Messages sent while this was loading stay, after the saved ones.
      set((s) => ({ ...s, chat: addMessages(saved, s.chat), chatStatus: "ready" }));
    } catch (e) {
      console.error(e);
      set((s) => ({ ...s, chatStatus: "error" }));
    }
  }

  /** A bubble that isn't saved: an error, or a note about an Undo. */
  const assistantSays = (text: string) =>
    set((s) => ({ ...s, chat: [...s.chat, { id: `local-${newId()}`, from: "assistant", text }] }));

  async function sendMessage(text: string): Promise<void> {
    if (state.chatWaiting || !state.userId) return;
    const id = `local-${newId()}`;
    set((s) => ({ ...s, chat: [...s.chat, { id, from: "user", text }], chatWaiting: true }));
    try {
      const saved = toChatMessages(await assistant.askAssistant(text), new Date());
      set((s) => ({ ...s, chat: addMessages(s.chat.filter((m) => m.id !== id), saved), chatWaiting: false }));
    } catch (e) {
      set((s) => ({ ...s, chatWaiting: false }));
      assistantSays((e as Error).message);
    }
  }

  /** Keep or Undo. The tasks are loaded again after, so the calendar shows exactly what was saved. */
  async function decide(messageId: string, action: "keep" | "undo"): Promise<void> {
    const m = state.chat.find((c) => c.id === messageId);
    if (state.deciding || m?.from !== "assistant" || !m.proposal) return;
    const { id } = m.proposal;
    await change(
      (s) => ({ ...s, deciding: messageId }),
      async () => {
        try {
          const { status, message } = await assistant.decidePlan(id, action);
          set((s) => ({ ...s, chat: setProposal(s.chat, messageId, status) }));
          if (message) assistantSays(message);
        } catch (e) {
          assistantSays((e as Error).message);
        }
      },
    );
    set((s) => ({ ...s, deciding: null }));
  }

  /* ----- Notifications ----- */

  async function loadNotificationsNow(): Promise<void> {
    try {
      const rows = await notificationsDb.loadNotifications();
      // A save that started while loading loads again when it ends.
      if (state.notificationsPending === 0) set((s) => ({ ...s, notifications: rows, notificationsStatus: "ready" }));
    } catch (e) {
      if (state.notificationsStatus === "ready") fail(e);
      else set((s) => ({ ...s, notificationsStatus: "error" }));
    }
  }

  /** Shows a change to notifications at once, saves it, then loads them again. */
  async function notificationChange(optimistic: (rows: NotificationRow[]) => NotificationRow[], save: () => Promise<void>) {
    set((s) => ({
      ...s,
      notifications: optimistic(s.notifications),
      notificationsPending: s.notificationsPending + 1,
      error: null,
    }));
    try {
      await save();
    } catch (e) {
      fail(e);
    }
    set((s) => ({ ...s, notificationsPending: s.notificationsPending - 1 }));
    if (state.notificationsPending === 0) await loadNotificationsNow();
  }

  const patchNotification = (id: string, patch: Partial<NotificationRow>) => (rows: NotificationRow[]) =>
    rows.map((r) => (r.id === id ? { ...r, ...patch } : r));

  /** Several changes often arrive together (a partner ticking off steps): load once after them. */
  let reloadTimer: ReturnType<typeof setTimeout> | undefined;
  function reloadPartners() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => void loadPartnersNow(), 400);
  }

  /** Partner saves, one at a time in the order tapped (+1, Undo, +1 must not arrive as Undo, +1, +1). */
  let partnerQueue: Promise<unknown> = Promise.resolve();

  /** Shows a partner change at once, saves it, then loads partners again (which undoes it if it failed). */
  async function partnerChange(optimistic: (s: State) => State, save: () => Promise<void>): Promise<boolean> {
    set((s) => ({ ...optimistic(s), partnersPending: s.partnersPending + 1, error: null }));
    let ok = true;
    const run = partnerQueue.then(save);
    partnerQueue = run.catch(() => {});
    try {
      await run;
    } catch (e) {
      ok = false;
      fail(e);
    }
    set((s) => ({ ...s, partnersPending: s.partnersPending - 1 }));
    if (state.partnersPending === 0) await loadPartnersNow();
    return ok;
  }

  const patchPartner = (s: State, id: string, fn: (p: Partner) => Partner): State => ({
    ...s,
    partners: s.partners.map((p) => (p.id === id ? fn(p) : p)),
  });

  const reloadTasks = (quiet = false) =>
    serial(async () => {
      const { userId } = state;
      if (!userId) return;
      try {
        const tasks = await fetchLoaded(userId);
        // A save that started while loading reloads again when it ends.
        if (state.pending === 0) set((s) => ({ ...s, rows: tasks.rows, occs: tasks.occs, months: [...loadedMonths] }));
      } catch (e) {
        // Months only just asked for never arrived: their page offers Try again.
        const missing = [...loadedMonths].filter((m) => !state.months.includes(m));
        missing.forEach((m) => loadedMonths.delete(m));
        set((s) => ({ ...s, failedMonths: [...s.failedMonths, ...missing] }));
        if (quiet) console.error(e);
        else fail(e);
      }
    });

  /** Loads the months of [from, to) that aren't loaded yet (the calendar calls this as you move). */
  const ensureRange = (from: Date, to: Date) =>
    serial(async () => {
      const { userId } = state;
      if (!userId) return;
      const missing = monthKeys(from, to).filter((m) => !loadedMonths.has(m));
      if (missing.length === 0) return;
      set((s) => ({ ...s, failedMonths: s.failedMonths.filter((m) => !missing.includes(m)) }));
      // Marked first, so the reload after a save that is running now includes them.
      missing.forEach((m) => loadedMonths.add(m));
      try {
        const parts = await Promise.all(monthRuns(missing).map((r) => db.loadTasks(userId, r.from, r.to)));
        // While a save runs, its reload (which includes these months) brings them in instead.
        if (state.pending > 0) return;
        set((s) => ({ ...s, rows: parts.at(-1)?.rows ?? s.rows, occs: mergeOccs(s.occs, ...parts.map((p) => p.occs)), months: [...loadedMonths] }));
      } catch (e) {
        missing.forEach((m) => loadedMonths.delete(m));
        console.error(e);
        set((s) => ({ ...s, failedMonths: [...s.failedMonths, ...missing] }));
      }
    });

  /**
   * Show a change at once (`optimistic`), save it (`save`), then reload. On failure the
   * message is shown and the reload (or, for settings and categories, a full load) undoes it.
   */
  /** Saves run one at a time, in the order tapped (so "add" always reaches the database before "remove"). */
  let queue: Promise<unknown> = Promise.resolve();
  /** Focus session saves, also one at a time (a row is created before it is updated). */
  let focusQueue: Promise<unknown> = Promise.resolve();

  async function change(optimistic: (s: State) => State, save: () => Promise<void>, reload: "tasks" | "all" = "tasks") {
    changes += 1;
    set((s) => ({ ...optimistic(s), pending: s.pending + 1, error: null }));
    const run = queue.then(save);
    queue = run.catch(() => {});
    try {
      await run;
    } catch (e) {
      if (reload === "all") accountStale = true;
      fail(e);
    }
    set((s) => ({ ...s, pending: s.pending - 1 }));
    if (state.pending > 0) return;
    if (accountStale) await loadAll();
    else await reloadTasks();
  }

  /* Optimistic helpers on the raw rows */
  const patchOcc = (s: State, taskId: string, date: string, fn: (o: OccurrenceRow) => OccurrenceRow): State => ({
    ...s,
    occs: s.occs.map((o) => (o.task_id === taskId && o.occurrence_date === date ? fn(o) : o)),
  });
  const patchRow = (s: State, taskId: string, fn: (r: TaskRowWithSteps) => TaskRowWithSteps): State =>
    s.rows[taskId] ? { ...s, rows: { ...s.rows, [taskId]: fn(s.rows[taskId]) } } : s;

  function addTask(edit: TaskEdit): string {
    const { userId, settings } = state;
    if (!userId) return "";
    // A sensible moment to ask for notifications: you just planned something (asked once).
    askForPush(userId, { once: true });
    const id = newId();
    const writes = planAdd({ userId, id, reminderMinutes: settings.reminderMinutes }, edit);
    const insert = writes[0] as Extract<Write, { op: "insertTask" }>;
    const date = localDay(edit.start);
    void change(
      (s) => ({
        ...s,
        rows: { ...s.rows, [id]: draftRow(insert.row) },
        occs: [...s.occs, { task_id: id, occurrence_date: date, start_at: insert.row.start_at, end_at: insert.row.end_at, status: "todo" }],
      }),
      () => db.runWrites(writes),
    );
    return occurrenceKey(id, date);
  }

  const actions = {
    addTask,

    /** Saves the Edit sheet. Returns the task's address key after the change (it can change). */
    updateTask(task: TaskView, edit: TaskEdit, scope: EditScope): string {
      const { userId } = state;
      if (!userId) return task.id;
      const id = newId();
      const writes = planEdit(task, edit, scope, { userId, newId: id });
      const start = edit.start.toISOString();
      const end = edit.end.toISOString();
      const repeating = task.repeat !== "none";
      const common = { title: edit.title, category_id: edit.categoryId || null, notes: edit.notes, is_private: edit.isPrivate };
      // Where the task is afterwards. With a new repeat pattern this day may no longer be one of
      // its days, so a plain task id (= its next time) is used.
      const series = scope === "future" && writes.some((w) => w.op === "insertTask") ? id : task.taskId;
      let key = task.id;
      if (!repeating) key = occurrenceKey(task.taskId, localDay(edit.start));
      else if (scope !== "one") key = sameRule(task.rule, edit.rule) ? occurrenceKey(series, localDay(edit.start)) : series;

      void change(
        (s) => {
          if (!repeating) {
            const moved = { ...s, occs: s.occs.map((o) => (o.task_id === task.taskId ? { ...o, occurrence_date: localDay(edit.start), start_at: start, end_at: end } : o)) };
            return patchRow(moved, task.taskId, (r) => ({ ...r, ...common, start_at: start, end_at: end, ...ruleColumns(edit.rule, edit.start) }));
          }
          if (scope === "one") return patchOcc(s, task.taskId, task.occurrenceDate, (o) => ({ ...o, start_at: start, end_at: end }));
          if (scope === "all") return patchRow(s, task.taskId, (r) => ({ ...r, ...common }));
          return s; // "This and future" shows after the reload
        },
        () => db.runWrites(writes),
      );
      return key;
    },

    deleteTask(task: TaskView, scope: EditScope) {
      const writes = planDelete(task, scope);
      const whole = writes.some((w) => w.op === "deleteTask");
      void change(
        (s) => ({
          ...s,
          occs: s.occs.filter(
            (o) =>
              o.task_id !== task.taskId ||
              (!whole && scope === "one" && o.occurrence_date !== task.occurrenceDate) ||
              (!whole && scope === "future" && o.occurrence_date < task.occurrenceDate),
          ),
        }),
        () => db.runWrites(writes),
      );
    },

    /**
     * Saves focus timer rows for one task occurrence, in order. The timer keeps going if a save
     * fails: the message shows, and the next save sends the whole row again.
     */
    saveFocus(task: { taskId: string; occurrenceDate: string }, sessions: SessionRow[]) {
      const { userId } = state;
      if (!userId || sessions.length === 0) return;
      set((s) => ({ ...s, focusPending: s.focusPending + 1 }));
      const run = focusQueue.then(async () => {
        for (const r of sessions) await db.saveFocusSession({ ...r, userId, taskId: task.taskId, occurrenceDate: task.occurrenceDate });
      });
      focusQueue = run.catch(() => {});
      run.catch(fail).finally(() => set((s) => ({ ...s, focusPending: s.focusPending - 1 })));
    },

    setDone(task: TaskView, done: boolean) {
      void change(
        (s) => patchOcc(s, task.taskId, task.occurrenceDate, (o) => ({ ...o, status: done ? "done" : "todo" })),
        () => db.runWrites(planSetDone(task, done, new Date())),
      );
    },

    /** +15 min: moves this task's end later (this day only for a repeating task). */
    extend(task: TaskView, minutes = 15) {
      const end = new Date(task.end.getTime() + minutes * 60000).toISOString();
      void change(
        (s) => patchOcc(s, task.taskId, task.occurrenceDate, (o) => ({ ...o, end_at: end })),
        () => db.runWrites(planExtend(task, minutes)),
      );
    },

    toggleStep(task: TaskView, stepId: string) {
      const step = task.steps.find((s) => s.id === stepId);
      if (!step) return;
      void change(
        (s) =>
          patchRow(s, task.taskId, (r) => ({
            ...r,
            task_steps: r.task_steps.map((st) => (st.id === stepId ? { ...st, done: !step.done } : st)),
          })),
        () => db.setStepDone(stepId, !step.done),
      );
    },

    addStep(task: TaskView, label: string) {
      const id = newId();
      const position = task.steps.length;
      void change(
        (s) => patchRow(s, task.taskId, (r) => ({ ...r, task_steps: [...r.task_steps, { id, task_id: task.taskId, label, done: false, position }] })),
        () => db.addStep({ id, taskId: task.taskId, label, position }),
      );
    },

    setCategoryColor(id: string, color: string) {
      void change(
        (s) => ({ ...s, categories: s.categories.map((c) => (c.id === id ? { ...c, color } : c)) }),
        () => db.setCategoryColor(id, color),
        "all",
      );
    },

    addCategory(name: string, color: string) {
      const { userId, categories } = state;
      if (!userId) return;
      const id = newId();
      void change(
        (s) => ({ ...s, categories: [...s.categories, { id, name, color }] }),
        () => db.addCategory({ id, userId, name, color, position: categories.length }),
        "all",
      );
    },

    /** Quick start: adds the chip's task at the next free time today; tapping again removes it. */
    toggleQuickStart(label: string, now: Date) {
      const existing = state.quick[label];
      if (existing) {
        const { [label]: _, ...quick } = state.quick;
        void _;
        set((s) => ({ ...s, quick }));
        void change(
          (s) => ({ ...s, occs: s.occs.filter((o) => o.task_id !== existing) }),
          () => db.runWrites([{ op: "deleteTask", id: existing }]),
        );
        return;
      }
      const q = QUICK_START.find((x) => x.label === label);
      if (!q) return;
      const category = state.categories.find((c) => c.name === q.category) ?? state.categories[0];
      const { settings } = state;
      const slot = nextFreeSlot(views(state), now, settings.defaultTaskMinutes, settings.autoBuffer);
      const key = addTask({
        title: label,
        categoryId: category?.id ?? "",
        ...slot,
        notes: "",
        isPrivate: false,
        rule: { freq: "none", interval: 1, days: [], until: null },
      });
      const { taskId } = parseOccurrenceKey(key);
      set((s) => ({ ...s, quick: { ...s.quick, [label]: taskId } }));
    },

    updateSettings(patch: Partial<Settings>) {
      const { userId } = state;
      if (!userId) return;
      // Switching a notification on: ask for permission to send them to this device.
      const NOTIFY_KEYS = ["reminders", "morningSummary", "friendActivity", "weeklySummary", "streakAlerts"] as const;
      if (NOTIFY_KEYS.some((k) => patch[k] === true)) askForPush(userId);
      void change(
        (s) => ({ ...s, settings: { ...s.settings, ...patch } }),
        () => db.saveProfile(userId, profilePatch(patch)),
        "all",
      );
    },

    /** After Supabase changed the sign-in email (lib/data/account.ts). */
    emailChanged: (email: string) => set((s) => ({ ...s, settings: { ...s.settings, email } })),

    /** Settings → Download my data. Resolves false (with a message shown) when it didn't work. */
    async downloadData(): Promise<boolean> {
      const { userId } = state;
      if (!userId) return false;
      set((s) => ({ ...s, error: null }));
      try {
        await downloadMyData(userId);
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },

    /* "Try again" buttons */
    retryAll,
    retryPartners() {
      if (state.refresh === "failed") return void loadAll();
      set((s) => ({ ...s, partnersStatus: "loading" }));
      void loadPartnersNow();
    },
    retryNotifications() {
      if (state.refresh === "failed") return void loadAll();
      set((s) => ({ ...s, notificationsStatus: "loading" }));
      void loadNotificationsNow();
    },
    retryChat() {
      if (state.refresh === "failed") return void loadAll();
      set((s) => ({ ...s, chatStatus: "loading" }));
      void loadChatNow();
    },

    dismissError: () => set((s) => ({ ...s, error: null })),

    /** Desktop Calendar "Show categories": tick or untick one. */
    showCategory: (id: string, shown: boolean) =>
      set((s) => ({
        ...s,
        hiddenCategories: shown ? s.hiddenCategories.filter((c) => c !== id) : [...new Set([...s.hiddenCategories, id])],
      })),

    /* ----- Notifications ----- */

    markAllRead() {
      const at = new Date();
      void notificationChange(
        (rows) => rows.map((r) => (r.read_at ? r : { ...r, read_at: at.toISOString() })),
        () => notificationsDb.markAllRead(at),
      );
    },

    markNotificationRead(id: string) {
      const at = new Date();
      void notificationChange(patchNotification(id, { read_at: at.toISOString() }), () => notificationsDb.markRead(id, at));
    },

    /** Start, Plan it or Not now was used: the buttons go away and it counts as read. */
    actOnNotification(id: string) {
      const at = new Date().toISOString();
      void notificationChange(patchNotification(id, { acted_at: at, read_at: at }), () =>
        notificationsDb.markActed(id, new Date(at)),
      );
    },

    /** Snooze 15 min: hidden until the reminder comes back. */
    snoozeNotification(id: string) {
      const at = new Date();
      const until = new Date(at.getTime() + notificationsDb.SNOOZE_MINUTES * 60000).toISOString();
      void notificationChange(patchNotification(id, { read_at: at.toISOString(), snoozed_until: until }), () =>
        notificationsDb.snooze(id, at),
      );
    },

    /* ----- Planning assistant ----- */
    /** A suggestion's button: adds the plan it makes to the chat. Resolves true when there is one. */
    async planSuggestion(request: PlanRequest): Promise<boolean> {
      set((s) => ({ ...s, error: null }));
      try {
        const saved = toChatMessages(await assistant.askForPlan(request), new Date());
        set((s) => ({ ...s, chat: addMessages(s.chat, saved) }));
        return true;
      } catch (e) {
        fail(e);
        return false;
      }
    },
    sendMessage: (text: string) => void sendMessage(text),
    keepProposal: (messageId: string) => void decide(messageId, "keep"),
    /** Before Keep: turns the plan down. After Keep: puts the calendar back as it was. */
    undoProposal: (messageId: string) => void decide(messageId, "undo"),

    /* ----- Partners ----- */

    /** What you let this partner see ("…" menu on Friend's week). */
    setPartnerShare(id: string, level: ShareLevel) {
      const { userId } = state;
      if (!userId) return;
      void partnerChange(
        (s) => patchPartner(s, id, (p) => ({ ...p, myShareLevel: level })),
        () => partnersDb.setShareLevel(userId, id, level),
      );
    },

    /** Cheer or nudge, about the task it fits when you can see task names. Once of each a day. */
    send(partnerId: string, kind: "cheer" | "nudge") {
      const partner = state.partners.find((p) => p.id === partnerId);
      if (!partner || partner.sent[kind]) return;
      const taskId = reactionTask(partner, kind, new Date());
      void partnerChange(
        (s) => patchPartner(s, partnerId, (p) => ({ ...p, sent: { ...p.sent, [kind]: true } })),
        () => partnersDb.sendReaction(partnerId, kind, taskId),
      );
    },

    /** Ends the partnership for both of you. Resolves true when it worked. */
    removePartner(partnerId: string): Promise<boolean> {
      const { userId } = state;
      if (!userId) return Promise.resolve(false);
      return partnerChange(
        (s) => ({ ...s, partners: s.partners.filter((p) => p.id !== partnerId) }),
        () => partnersDb.removePartner(userId, partnerId),
      );
    },

    setGoal(partnerId: string, title: string, target: number) {
      void partnerChange(
        (s) =>
          patchPartner(s, partnerId, (p) => ({
            ...p,
            goal: { title, target, you: Math.min(p.goal?.you ?? 0, target), them: Math.min(p.goal?.them ?? 0, target) },
          })),
        () => partnersDb.setSharedGoal(partnerId, title, target),
      );
    },

    deleteGoal(partnerId: string) {
      void partnerChange(
        (s) => patchPartner(s, partnerId, (p) => ({ ...p, goal: null })),
        () => partnersDb.deleteSharedGoal(partnerId),
      );
    },

    /** "+1" on your own count this week, or -1 to undo. */
    bumpGoal(partnerId: string, delta: 1 | -1) {
      void partnerChange(
        (s) =>
          patchPartner(s, partnerId, (p) =>
            p.goal ? { ...p, goal: { ...p.goal, you: Math.max(0, Math.min(p.goal.target, p.goal.you + delta)) } } : p,
          ),
        () => partnersDb.bumpSharedGoal(partnerId, delta),
      );
    },

    /** Accepts an invite. Resolves with the inviter's id, or throws a friendly message. */
    async acceptInvite(code: string, share: ShareLevel): Promise<string> {
      set((s) => ({ ...s, partnersPending: s.partnersPending + 1 }));
      try {
        return await partnersDb.acceptInvite(code, share);
      } finally {
        set((s) => ({ ...s, partnersPending: s.partnersPending - 1 }));
        await loadPartnersNow();
      }
    },
  };

  return { get, subscribe, loadAll, watchReturn, ensureRange, fail, actions };
}

/** `more` after `chat`, without messages it already has. */
function addMessages(chat: ChatMessage[], more: ChatMessage[]): ChatMessage[] {
  const have = new Set(chat.map((m) => m.id));
  return [...chat, ...more.filter((m) => !have.has(m.id))];
}

function setProposal(chat: ChatMessage[], id: string, status: "kept" | "undone"): ChatMessage[] {
  return chat.map((m) => (m.id === id && m.from === "assistant" && m.proposal ? { ...m, proposal: { ...m.proposal, status } } : m));
}

/** Task views, worked out once per change of the rows, occurrences or categories. */
const viewCache = new WeakMap<OccurrenceRow[], { rows: State["rows"]; categories: Category[]; views: TaskView[] }>();
function views(s: State): TaskView[] {
  const hit = viewCache.get(s.occs);
  if (hit && hit.rows === s.rows && hit.categories === s.categories) return hit.views;
  const v = toTaskViews(s.occs, s.rows, s.categories);
  viewCache.set(s.occs, { rows: s.rows, categories: s.categories, views: v });
  return v;
}

type Store = ReturnType<typeof createStore>;
const StoreContext = createContext<Store | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createStore);
  useEffect(() => {
    void store.loadAll();
    return store.watchReturn();
  }, [store]);
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("DataProvider is missing");
  return s;
}

function useStoreState<T>(pick: (s: State) => T): T {
  const store = useStore();
  return useSyncExternalStore(
    store.subscribe,
    () => pick(store.get()),
    () => pick(initialState),
  );
}

/* ---------- The clock ---------- */

let clockNow = minute(new Date());
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | undefined;

function minute(d: Date): Date {
  const m = new Date(d);
  m.setSeconds(0, 0);
  return m;
}

function tickClock() {
  const m = minute(new Date());
  if (m.getTime() === clockNow.getTime()) return;
  clockNow = m;
  clockListeners.forEach((l) => l());
}

function subscribeClock(l: () => void) {
  clockListeners.add(l);
  if (!clockTimer) {
    clockTimer = setInterval(tickClock, 10_000);
    document.addEventListener("visibilitychange", tickClock);
  }
  tickClock();
  return () => {
    clockListeners.delete(l);
    if (clockListeners.size === 0) {
      clearInterval(clockTimer);
      clockTimer = undefined;
      document.removeEventListener("visibilitychange", tickClock);
    }
  };
}

/** Any fixed time: screens draw nothing until the data has loaded in the browser (AppShell). */
const SERVER_NOW = new Date(2026, 0, 1);

/* ---------- Hooks the screens use ---------- */

/** The current time, to the minute. Moves on by itself. */
export function useNow(): Date {
  return useSyncExternalStore(subscribeClock, () => clockNow, () => SERVER_NOW);
}

/** Whether the signed-in user's data has loaded. AppShell shows the loading and error pages. */
export function useDataStatus(): Status {
  return useStoreState((s) => s.status);
}

/** False for people who only sign in with Google. */
export function useHasPassword(): boolean {
  return useStoreState((s) => s.hasPassword);
}

export function useActions() {
  return useStore().actions;
}

/** True while a change is being saved. The page is marked busy (AppShell); see also guardLeaving. */
export function useSaving(): boolean {
  return useStoreState(isSaving);
}

/** The last failed save, to show at the bottom of the screen. */
export function useSaveError(): string | null {
  return useStoreState((s) => s.error);
}

export function useCategories(): Category[] {
  return useStoreState((s) => s.categories);
}

/** Tasks (task rows, so a repeating task counts once) per category id. */
export function useCategoryCounts(): Record<string, number> {
  const rows = useStoreState((s) => s.rows);
  return useMemo(() => countByCategory(rows), [rows]);
}

/**
 * Every loaded task occurrence with its category, in time order.
 * `empty: true` (the Calendar's `?empty=1` preview of the first-run version) gives none.
 */
export function useTasks({ empty = false }: { empty?: boolean } = {}): TaskView[] {
  const all = useStoreState(views);
  return empty ? NONE : all;
}
const NONE: TaskView[] = [];

/**
 * Makes sure the tasks of [from, to) are loaded (the calendar passes the days it shows).
 * Months already loaded aren't loaded again; null loads nothing. `retry` tries failed ones again.
 */
export function useLoadRange(range: { from: Date; to: Date } | null): { status: LoadStatus; retry: () => void } {
  const store = useStore();
  const ready = useStoreState((s) => s.status === "ready");
  const from = range?.from.getTime();
  const to = range?.to.getTime();
  const load = useCallback(() => {
    if (from !== undefined && to !== undefined) void store.ensureRange(new Date(from), new Date(to));
  }, [store, from, to]);
  useEffect(() => {
    if (ready) load();
  }, [ready, load]);
  const months = useStoreState((s) => s.months);
  const failed = useStoreState((s) => s.failedMonths);
  const wanted = range ? monthKeys(range.from, range.to) : [];
  const status = wanted.every((m) => months.includes(m)) ? "ready" : wanted.some((m) => failed.includes(m)) ? "error" : "loading";
  return { status, retry: load };
}

/**
 * Your streak and the focus timer totals of the last weeks, for Profile. Loaded again whenever
 * tasks change. `streak` is null until loaded.
 */
export function useProfileExtras(): { streak: Streak | null; focus: FocusTotals } {
  const [extras, setExtras] = useState<{ streak: Streak | null; focus: FocusTotals }>({ streak: null, focus: {} });
  const store = useStore();
  // Not while the remembered planner is being replaced: that would load everything here twice.
  const ready = useStoreState((s) => s.status === "ready" && s.refresh !== "running" && s.pending === 0 && s.focusPending === 0);
  const occs = useStoreState((s) => s.occs);
  const today = startOfDay(useNow()).getTime();
  useEffect(() => {
    if (!ready) return;
    let live = true;
    // The day before too: a session can start just before midnight.
    Promise.all([db.loadStreak(), db.loadFocusTotals(addDays(new Date(today), -HISTORY_DAYS - 1))])
      .then(([streak, focus]) => live && setExtras({ streak, focus }))
      .catch((e) => live && store.fail(e));
    return () => {
      live = false;
    };
  }, [store, ready, occs, today]);
  return extras;
}

/** Loaded, and how many tasks (task rows) the user has, for the first-run calendar. */
export function useTaskCount(): { ready: boolean; count: number } {
  const ready = useStoreState((s) => s.status === "ready");
  const count = useStoreState((s) => Object.keys(s.rows).length);
  return { ready, count };
}

/** Category ids unticked under "Show categories" (desktop Calendar). */
export function useHiddenCategories(): string[] {
  return useStoreState((s) => s.hiddenCategories);
}

/** Loads the day a task's key names, if it isn't loaded yet. */
export function useTaskLoad(key: string): ReturnType<typeof useLoadRange> {
  const { retryAll } = useActions();
  const refresh = useStoreState((s) => s.refresh);
  const { date } = parseOccurrenceKey(key);
  const day = date ? new Date(`${date}T00:00:00`) : null;
  const load = useLoadRange(day && !isNaN(day.getTime()) ? { from: day, to: addDays(day, 1) } : null);
  // A task that isn't in the planner remembered on this device may be a newer one.
  if (refresh === "running") return { ...load, status: "loading" };
  return refresh === "failed" ? { status: "error", retry: retryAll } : load;
}

/**
 * One occurrence by its key (`<task id>_<yyyy-MM-dd>`), or a plain task id (its next time).
 * `undefined` while loading or saving (so a page never flashes "not here"), `null` if it doesn't exist.
 * A day outside the months already loaded (a link to a far date) is loaded first.
 */
export function useTask(key: string): TaskView | null | undefined {
  const all = useTasks();
  const busy = useStoreState((s) => s.status !== "ready" || s.pending > 0);
  const now = useNow();
  const { taskId, date } = parseOccurrenceKey(key);
  // A day that couldn't be loaded isn't "not here": the page shows useTaskLoad's Try again.
  const { status } = useTaskLoad(key);
  const found = date
    ? all.find((t) => t.id === key)
    : (all.find((t) => t.taskId === taskId && t.end >= now) ?? all.findLast((t) => t.taskId === taskId));
  if (found) return found;
  return busy || status !== "ready" ? undefined : null;
}

export function useSettings(): Settings {
  return useStoreState((s) => s.settings);
}

export function usePartners(): Partner[] {
  return useStoreState((s) => s.partners);
}

/** Partners load after the tasks: Friends shows its empty state only once this is "ready". */
export function usePartnersStatus(): LoadStatus {
  return useStoreState((s) => s.partnersStatus);
}

export function useNotificationsStatus(): LoadStatus {
  return useStoreState((s) => s.notificationsStatus);
}

export function useChatStatus(): LoadStatus {
  return useStoreState((s) => s.chatStatus);
}

/** The Recent activity lines (desktop Friends). */
export function useActivity(): ActivityItem[] {
  const rows = useStoreState((s) => s.activity);
  const now = useNow();
  return useMemo(() => buildActivity(rows, now), [rows, now]);
}

/**
 * What /join/<code> shows: undefined while loading, or an error message if it couldn't load.
 */
export function useInviteInfo(code: string): InviteInfo | string | undefined {
  const [info, setInfo] = useState<{ code: string; value: InviteInfo | string } | null>(null);
  useEffect(() => {
    let live = true;
    partnersDb
      .loadInvite(code)
      .then((value) => live && setInfo({ code, value }))
      .catch((e: Error) => live && setInfo({ code, value: e.message }));
    return () => {
      live = false;
    };
  }, [code]);
  return info?.code === code ? info.value : undefined;
}

export function useNotifications(): AppNotification[] {
  const rows = useStoreState((s) => s.notifications);
  const now = useNow();
  return useMemo(() => toAppNotifications(rows, now), [rows, now]);
}

export function useHasUnread(): boolean {
  return useNotifications().some((n) => n.unread);
}

export function useChat(): ChatMessage[] {
  return useStoreState((s) => s.chat);
}

/** True while the assistant is answering. */
export function useChatWaiting(): boolean {
  return useStoreState((s) => s.chatWaiting);
}

/** The message whose Keep or Undo is being saved. */
export function useDeciding(): string | null {
  return useStoreState((s) => s.deciding);
}

/** The last kept proposal, for the "Undo changes" chip. */
export function useLastKept(): string | null {
  const chat = useChat();
  const kept = chat.filter((m) => m.from === "assistant" && m.proposal?.status === "kept");
  return kept.at(-1)?.id ?? null;
}

/** Quick start label → id of the task it added (this visit). */
export function useQuickStart(): Record<string, string> {
  return useStoreState((s) => s.quick);
}

const noSubscribe = () => () => {};

/**
 * Your invite link: this site's address + /join/<random code> (DECISIONS #2).
 * `shown` drops "https://", as the designs show it; `url` is what Copy and Share send.
 */
export function useInviteLink(): { shown: string; url: string; ready: boolean } {
  const host = useSyncExternalStore(noSubscribe, () => window.location.host, () => "");
  const code = useStoreState((s) => s.inviteCode);
  if (!code) return { shown: "Making your link…", url: "", ready: false };
  const path = `/join/${code}`;
  return { shown: `${host}${path}`, url: host ? `${window.location.protocol}//${host}${path}` : path, ready: true };
}
