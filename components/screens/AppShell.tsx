"use client";

import type { ReactNode } from "react";
import { BottomTabBar, Toast, type Tab } from "@/components/ui";
import { useActions, useDataReady, useSaveError, useSaving } from "@/lib/data/store";
import { cn } from "@/lib/utils/cn";

/**
 * The frame around every main page.
 * - Under 1024px: the phone screen, then the bottom tab bar (76px).
 * - 1024px and wider: the desktop page (sidebar + content), when the page has one.
 * Both are in the page and CSS shows one, so there is no flash while the page loads.
 * Until the signed-in user's data has loaded, the page stays blank (no flash of an empty Home).
 * A failed save shows its message at the bottom.
 */
type Props = {
  tab?: Tab;
  phone: ReactNode;
  desktop?: ReactNode;
};

export function AppShell({ tab, phone, desktop }: Props) {
  const ready = useDataReady();
  const saving = useSaving();
  if (!ready) return <div className="h-dvh" aria-busy="true" />;
  return (
    <div className="contents" aria-busy={saving}>
      <SaveError />
      <div className={cn("flex h-dvh flex-col", desktop !== undefined && "lg:hidden")}>
        <div className="flex min-h-0 flex-1 flex-col">{phone}</div>
        {tab && <BottomTabBar active={tab} />}
      </div>
      {desktop !== undefined && <div className="hidden h-dvh lg:flex">{desktop}</div>}
    </div>
  );
}

function SaveError() {
  const error = useSaveError();
  const { dismissError } = useActions();
  return error ? <Toast message={error} onDismiss={dismissError} /> : null;
}

/** The scrolling body of a phone screen, with the design's 20px side padding. */
export function PhoneBody({ className, children }: { className?: string; children: ReactNode }) {
  return <main className={cn("flex min-h-0 flex-1 flex-col overflow-y-auto px-5", className)}>{children}</main>;
}

/** Big screen title with the small grey line under it ("Friends" / "Keep each other on track"). */
export function PageTitle({ title, subtitle, size = 26 }: { title: string; subtitle?: string; size?: 22 | 24 | 26 }) {
  return (
    <div>
      <h1
        className={cn(
          "font-semibold tracking-[-0.3px]",
          size === 26 ? "text-26" : size === 24 ? "text-24" : "text-22",
        )}
      >
        {title}
      </h1>
      {subtitle && <p className="mt-0.5 text-13 text-muted">{subtitle}</p>}
    </div>
  );
}

/** Section heading with an optional right side ("Up next" … "See all"). */
export function SectionTitle({ title, right, size = 17 }: { title: string; right?: ReactNode; size?: 15 | 16 | 17 | 18 }) {
  const cls = size === 15 ? "text-15" : size === 16 ? "text-16" : size === 17 ? "text-17" : "text-18";
  return (
    <div className="flex items-baseline justify-between">
      <h2 className={cn("font-semibold", cls)}>{title}</h2>
      {right}
    </div>
  );
}
