"use client";

import { useState, type ReactNode } from "react";
import { BottomTabBar, Button, EmptyState, LoadingBlocks, LoadProblem, Toast, type Tab } from "@/components/ui";
import { DesktopFrame } from "@/components/screens/DesktopFrame";
import { useActions, useDataStatus, useSaveError, useSaving, type LoadStatus } from "@/lib/data/store";
import { cn } from "@/lib/utils/cn";
import { useIsDesktop } from "@/lib/utils/use-desktop";

/**
 * The frame around every main page.
 * - Under 1024px: the phone screen, then the bottom tab bar (76px).
 * - 1024px and wider: the desktop page (sidebar + content), when the page has one.
 * Both are in the page and CSS shows one, so there is no flash while the page loads.
 * Until the signed-in user's data has loaded, grey shapes show (no flash of an empty Home). If it
 * can't be loaded, the page says so with Try again, so it never looks as if your tasks were gone.
 * `load` does the same for a page that needs something more (Friends: partners).
 * A failed save shows its message at the bottom.
 */
type Props = {
  tab?: Tab;
  phone: ReactNode;
  desktop?: ReactNode;
  load?: { status: LoadStatus; problem: string; retry: () => void };
};

export function AppShell({ tab, phone, desktop, load }: Props) {
  const status = useDataStatus();
  const saving = useSaving();
  const { retryAll } = useActions();
  if (status === "loading") return <Standby tab={tab} busy />;
  if (status === "error") {
    return (
      <Standby tab={tab}>
        <LoadProblem
          title="Couldn't load your planner"
          body="Your tasks are safe. Check your connection and try again."
          onRetry={retryAll}
        />
      </Standby>
    );
  }
  if (status === "signed-out") {
    return (
      <Standby>
        <div className="flex flex-1 items-center justify-center p-5">
          <EmptyState
            page
            title="You're signed out"
            body="Sign in again to see your planner."
            actions={
              <Button href="/sign-in" size={46}>
                Sign in
              </Button>
            }
          />
        </div>
      </Standby>
    );
  }
  if (load?.status === "loading") return <Standby tab={tab} busy sidebar />;
  if (load?.status === "error") {
    return (
      <Standby tab={tab} sidebar>
        <LoadProblem title={load.problem} onRetry={load.retry} />
      </Standby>
    );
  }
  return (
    <div className="contents" aria-busy={saving}>
      <SaveError />
      {desktop === undefined ? <PhoneLayout tab={tab}>{phone}</PhoneLayout> : <Layouts tab={tab} phone={phone} desktop={desktop} />}
    </div>
  );
}

function PhoneLayout({ tab, hideOnDesktop, children }: { tab?: Tab; hideOnDesktop?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex h-dvh flex-col", hideOnDesktop && "lg:hidden")}>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      {tab && <BottomTabBar active={tab} />}
    </div>
  );
}

/**
 * Builds only the layout this screen size shows. Once shown, a layout stays (hidden with CSS), so
 * turning a tablet and back keeps what was open. Only drawn once the data has loaded, so never on
 * the server, where the screen size isn't known.
 */
function Layouts({ tab, phone, desktop }: Required<Pick<Props, "phone" | "desktop">> & Pick<Props, "tab">) {
  const wide = useIsDesktop();
  const [shown, setShown] = useState({ phone: !wide, desktop: wide });
  if (wide ? !shown.desktop : !shown.phone) setShown({ phone: shown.phone || !wide, desktop: shown.desktop || wide });
  return (
    <>
      {shown.phone && (
        <PhoneLayout tab={tab} hideOnDesktop>
          {phone}
        </PhoneLayout>
      )}
      {shown.desktop && <div className="hidden h-dvh lg:flex">{desktop}</div>}
    </>
  );
}

/** The page while something loads or couldn't: the phone's tabs (and the desktop sidebar) stay usable. */
function Standby({ tab, busy, sidebar, children }: { tab?: Tab; busy?: boolean; sidebar?: boolean; children?: ReactNode }) {
  const body = <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children ?? <LoadingBlocks />}</main>;
  return (
    <div className="flex h-dvh flex-col" aria-busy={busy}>
      {sidebar && tab ? (
        <div className="flex min-h-0 flex-1">
          <div className="hidden lg:contents">
            <DesktopFrame active={tab}>{null}</DesktopFrame>
          </div>
          {body}
        </div>
      ) : (
        body
      )}
      {tab && (
        <div className="lg:hidden">
          <BottomTabBar active={tab} />
        </div>
      )}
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
