"use client";

/**
 * Phase 4 data store: the sample data from mock.ts held in React state, so buttons work
 * (mark as done, add a task, keep an AI plan…) until the page is reloaded.
 * Screens only use the hooks below. Phase 5 replaces the inside of this file with Supabase.
 */
import { createContext, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  CATEGORIES,
  CHAT,
  INVITE_CODE,
  MOCK_NOW,
  NOTIFICATIONS,
  PARTNERS,
  PROPOSAL_TASKS,
  QUICK_START,
  SETTINGS,
  TASKS,
} from "./mock";
import { nextFreeSlot } from "./schedule";
import type { AppNotification, Category, ChatMessage, Partner, Settings, ShareLevel, Task, TaskView } from "./types";

type State = {
  categories: Category[];
  tasks: Task[];
  notifications: AppNotification[];
  chat: ChatMessage[];
  settings: Settings;
  partners: Partner[];
  /** Quick start label → id of the task it added */
  quick: Record<string, string>;
  /** Partner id → what you sent today */
  sent: Record<string, { cheer?: boolean; nudge?: boolean }>;
  /** Proposal message id → ids of the tasks it added */
  kept: Record<string, string[]>;
};

export type NewTask = { title: string; categoryId: string; start: Date; end: Date };

let seq = 0;
const newId = (p: string) => `${p}-new-${++seq}`;

function blankTask(t: NewTask): Task {
  return { ...t, id: newId("t"), done: false, repeat: "none", reminderMinutes: 10, isPrivate: false, steps: [], notes: "" };
}

function useStoreValue() {
  const [s, set] = useState<State>(() => ({
    categories: CATEGORIES,
    tasks: TASKS,
    notifications: NOTIFICATIONS,
    chat: CHAT,
    settings: SETTINGS,
    partners: PARTNERS,
    quick: {},
    sent: {},
    kept: {},
  }));

  const actions = useMemo(() => {
    const tasks = (fn: (t: Task[]) => Task[]) => set((s) => ({ ...s, tasks: fn(s.tasks) }));
    const task = (id: string, fn: (t: Task) => Task) => tasks((all) => all.map((t) => (t.id === id ? fn(t) : t)));
    return {
      addTask: (t: NewTask) => {
        const created = blankTask(t);
        tasks((all) => [...all, created]);
        return created.id;
      },
      updateTask: (id: string, patch: Partial<NewTask>) => task(id, (t) => ({ ...t, ...patch })),
      deleteTask: (id: string) => tasks((all) => all.filter((t) => t.id !== id)),
      setDone: (id: string, done: boolean) => task(id, (t) => ({ ...t, done })),
      /** +15 min: moves this task's end 15 minutes later. */
      extend: (id: string, minutes = 15) => task(id, (t) => ({ ...t, end: new Date(t.end.getTime() + minutes * 60000) })),
      toggleStep: (id: string, stepId: string) =>
        task(id, (t) => ({ ...t, steps: t.steps.map((st) => (st.id === stepId ? { ...st, done: !st.done } : st)) })),
      addStep: (id: string, label: string) =>
        task(id, (t) => ({ ...t, steps: [...t.steps, { id: newId("s"), label, done: false }] })),

      setCategoryColor: (id: string, color: string) =>
        set((s) => ({ ...s, categories: s.categories.map((c) => (c.id === id ? { ...c, color } : c)) })),
      addCategory: (name: string, color: string) =>
        set((s) => ({ ...s, categories: [...s.categories, { id: newId("c"), name, color }] })),

      toggleQuickStart: (label: string) =>
        set((s) => {
          const existing = s.quick[label];
          if (existing) {
            const { [label]: _, ...quick } = s.quick;
            void _;
            return { ...s, quick, tasks: s.tasks.filter((t) => t.id !== existing) };
          }
          const q = QUICK_START.find((x) => x.label === label);
          if (!q) return s;
          const slot = nextFreeSlot(s.tasks, MOCK_NOW, s.settings.defaultTaskMinutes, s.settings.autoBuffer);
          const created = blankTask({ title: label, categoryId: q.categoryId, ...slot });
          return { ...s, quick: { ...s.quick, [label]: created.id }, tasks: [...s.tasks, created] };
        }),

      markAllRead: () => set((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, unread: false })) })),
      /** An inline action was used: the buttons go away and it counts as read. */
      actOnNotification: (id: string) =>
        set((s) => ({
          ...s,
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, unread: false, actions: undefined } : n)),
        })),

      sendMessage: (text: string) =>
        set((s) => ({ ...s, chat: [...s.chat, { id: newId("m"), from: "user", text }] })),
      keepProposal: (messageId: string) =>
        set((s) => {
          const created = PROPOSAL_TASKS.map(blankTask);
          return {
            ...s,
            tasks: [...s.tasks, ...created],
            kept: { ...s.kept, [messageId]: created.map((t) => t.id) },
            chat: setProposal(s.chat, messageId, "kept"),
          };
        }),
      undoProposal: (messageId: string) =>
        set((s) => {
          const ids = s.kept[messageId] ?? [];
          const { [messageId]: _, ...kept } = s.kept;
          void _;
          return {
            ...s,
            kept,
            tasks: s.tasks.filter((t) => !ids.includes(t.id)),
            chat: setProposal(s.chat, messageId, "undone"),
          };
        }),

      updateSettings: (patch: Partial<Settings>) => set((s) => ({ ...s, settings: { ...s.settings, ...patch } })),
      setPartnerShare: (id: string, shareLevel: ShareLevel) =>
        set((s) => ({ ...s, partners: s.partners.map((p) => (p.id === id ? { ...p, shareLevel } : p)) })),
      send: (partnerId: string, kind: "cheer" | "nudge") =>
        set((s) => ({ ...s, sent: { ...s.sent, [partnerId]: { ...s.sent[partnerId], [kind]: true } } })),
    };
  }, []);

  return { state: s, actions };
}

function setProposal(chat: ChatMessage[], id: string, status: "kept" | "undone"): ChatMessage[] {
  return chat.map((m) => (m.id === id && m.from === "assistant" && m.proposal ? { ...m, proposal: { ...m.proposal, status } } : m));
}

type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error("DataProvider is missing");
  return s;
}

/* ---------- Hooks the screens use ---------- */

/** The current time. Fixed to the design's moment until real data arrives (Phase 7). */
export function useNow(): Date {
  return MOCK_NOW;
}

export function useActions() {
  return useStore().actions;
}

export function useCategories(): Category[] {
  return useStore().state.categories;
}

/**
 * All tasks with their category. `empty: true` (the `?empty=1` preview of a new account)
 * leaves out the sample tasks, so only tasks added in this visit show.
 */
export function useTasks({ empty = false }: { empty?: boolean } = {}): TaskView[] {
  const { tasks, categories } = useStore().state;
  return useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    return tasks.flatMap((t) => {
      const category = byId.get(t.categoryId);
      if (!category || (empty && !t.id.includes("-new-"))) return [];
      return [{ ...t, category }];
    });
  }, [tasks, categories, empty]);
}

export function useTask(id: string): TaskView | null {
  return useTasks().find((t) => t.id === id) ?? null;
}

export function useSettings(): Settings {
  return useStore().state.settings;
}

export function usePartners(): Partner[] {
  return useStore().state.partners;
}

export function useSent() {
  return useStore().state.sent;
}

export function useNotifications(): AppNotification[] {
  return useStore().state.notifications;
}

export function useHasUnread(): boolean {
  return useNotifications().some((n) => n.unread);
}

export function useChat(): ChatMessage[] {
  return useStore().state.chat;
}

/** The last kept proposal, for the "Undo changes" chip. */
export function useLastKept(): string | null {
  const { chat } = useStore().state;
  const kept = chat.filter((m) => m.from === "assistant" && m.proposal?.status === "kept");
  return kept.at(-1)?.id ?? null;
}

export function useQuickStart(): Record<string, string> {
  return useStore().state.quick;
}

const noSubscribe = () => () => {};

/**
 * Your invite link: this site's address + /join/<random code> (DECISIONS #2).
 * `shown` drops "https://", as the designs show it; `url` is what Copy and Share send.
 */
export function useInviteLink(): { shown: string; url: string } {
  const host = useSyncExternalStore(noSubscribe, () => window.location.host, () => "");
  const path = `/join/${INVITE_CODE}`;
  return { shown: `${host}${path}`, url: host ? `${window.location.protocol}//${host}${path}` : path };
}
