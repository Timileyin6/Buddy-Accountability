"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { BottomSheet, Sidebar, type Tab } from "@/components/ui";
import { AddTaskForm } from "@/components/screens/home/AddTaskForm";
import { cn } from "@/lib/utils/cn";

/**
 * Desktop page: the sidebar (with its page-specific `sidebar` sections) and the page beside it.
 * "New task" opens the Add task dialog, unless the page handles it (`onNewTask`, e.g. Calendar,
 * which also adds to a chosen day).
 */
type Props = {
  active: Tab;
  compact?: boolean;
  sidebar?: ReactNode;
  onNewTask?: () => void;
  children: ReactNode;
};

const NewTask = createContext<() => void>(() => {});

/** Opens the same Add task dialog as the sidebar's "New task" (e.g. empty Home's "Add your first task"). */
export function useNewTask() {
  return useContext(NewTask);
}

export function DesktopFrame({ active, compact, sidebar, onNewTask, children }: Props) {
  const [adding, setAdding] = useState(false);
  const newTask = onNewTask ?? (() => setAdding(true));
  return (
    <NewTask.Provider value={newTask}>
      <Sidebar active={active} compact={compact} onNewTask={newTask}>
        {sidebar}
      </Sidebar>
      {children}
      {!onNewTask && (
        <BottomSheet open={adding} onClose={() => setAdding(false)} title="New task">
          <AddTaskForm onDone={() => setAdding(false)} />
        </BottomSheet>
      )}
    </NewTask.Provider>
  );
}

/** The main column beside the sidebar: 36px sides (32px on Calendar), scrolls on its own. */
export function DesktopMain({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <main className={cn("flex min-w-0 flex-1 flex-col overflow-y-auto", className ?? "gap-6.5 px-9 py-8")}>{children}</main>
  );
}
