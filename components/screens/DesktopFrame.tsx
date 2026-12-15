"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { BottomSheet, Sidebar, SidebarCategories, type Tab } from "@/components/ui";
import { BackButton } from "@/components/screens/BackButton";
import { AddTaskForm } from "@/components/screens/home/AddTaskForm";
import { useCategories } from "@/lib/data/store";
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

/**
 * Notifications, Settings and Task colours on desktop: a normal page beside the sidebar
 * (DECISIONS → Missing screens) with Back, a 30px title and the content up to `width` wide.
 */
export function DesktopSubpage({
  active,
  title,
  subtitle,
  fallback,
  right,
  width,
  children,
}: {
  active: Tab;
  title: string;
  subtitle?: string;
  fallback: string;
  right?: ReactNode;
  /** 760px (Notifications) or 980px (Settings, Task colours) */
  width: 760 | 980;
  children: ReactNode;
}) {
  const categories = useCategories();
  return (
    <DesktopFrame active={active} sidebar={<SidebarCategories categories={categories} />}>
      <DesktopMain className="px-9 py-8">
        <div className={cn("flex flex-col", width === 760 ? "max-w-190 gap-6" : "max-w-245 gap-6.5")}>
          <div className="flex items-center gap-3.5">
            <BackButton fallback={fallback} />
            <div className="flex-1">
              <h1 className="text-30 font-semibold tracking-[-0.4px]">{title}</h1>
              {subtitle && <p className="text-14 text-muted">{subtitle}</p>}
            </div>
            {right}
          </div>
          {children}
        </div>
      </DesktopMain>
    </DesktopFrame>
  );
}
