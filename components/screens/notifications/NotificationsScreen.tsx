"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button, EmptyState, LoadNote } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { SubpageHeader } from "@/components/screens/BackButton";
import { DesktopSubpage } from "@/components/screens/DesktopFrame";
import { useActions, useNotifications, useNotificationsStatus } from "@/lib/data/store";
import type { AppNotification } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";

/**
 * What the inline buttons do: Start opens the task's focus timer, Plan it opens the assistant,
 * Not now puts the notification away, and Snooze 15 min hides the reminder until the scheduled
 * job sends it again 15 minutes later.
 */
function useNotificationAction() {
  const router = useRouter();
  const { actOnNotification, snoozeNotification } = useActions();
  return (n: AppNotification, which: 0 | 1) => {
    const label = n.actions?.[which];
    if (label === "Snooze 15 min") return snoozeNotification(n.id);
    actOnNotification(n.id);
    if (label === "Start" && n.taskId) router.push(`/tasks/${n.taskId}/focus`);
    if (label === "Plan it") router.push("/?assistant=1");
  };
}

/**
 * A notification without buttons can be tapped: it is marked read, and the weekly summary
 * opens Profile. One with buttons is a plain box (its buttons do the work).
 */
function Row({ n, className, children }: { n: AppNotification; className: string; children: ReactNode }) {
  const { markNotificationRead } = useActions();
  const read = () => n.unread && markNotificationRead(n.id);
  if (n.actions) return <div className={className}>{children}</div>;
  if (n.href)
    return (
      <Link href={n.href} onClick={read} className={className}>
        {children}
      </Link>
    );
  return (
    <button type="button" onClick={read} className={cn(className, "w-full text-left")}>
      {children}
    </button>
  );
}

export function NotificationList({ surface = "phone" }: { surface?: "phone" | "desktop" }) {
  const items = useNotifications();
  const act = useNotificationAction();
  const groups = (["Today", "Earlier"] as const).map((g) => ({ title: g, items: items.filter((n) => n.group === g) }));
  const desktop = surface === "desktop";
  const status = useNotificationsStatus();
  const { retryNotifications } = useActions();

  return (
    <>
      <LoadNote
        status={status}
        loading="Loading your notifications…"
        error="Couldn't load your notifications."
        onRetry={retryNotifications}
      />
      {status === "ready" && items.length === 0 && (
        <div className="pt-6">
          <EmptyState title="You're all caught up" body="Reminders, cheers and nudges from friends show up here." />
        </div>
      )}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="flex flex-col gap-2">
              <h2 className="text-12 font-semibold tracking-[0.5px] text-muted uppercase">{g.title}</h2>
              <ul className="flex flex-col gap-2">
                {g.items.map((n) => (
                  <li key={n.id}>
                    <Row
                      n={n}
                      className={cn(
                        "flex rounded-18",
                        desktop ? "gap-3.5 px-4.5 py-4" : "gap-3 p-3.5",
                        n.unread ? "bg-surface" : "bg-white",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex shrink-0 items-center justify-center rounded-full text-14 font-semibold",
                          desktop ? "size-11" : "size-10",
                          !n.color && "bg-chip",
                        )}
                        style={n.color ? { background: tint(n.color, "avatar") } : undefined}
                      >
                        {n.mark}
                      </span>
                      <span className="flex flex-1 flex-col gap-1">
                        <span className="block text-14 leading-[1.45]">{n.text}</span>
                        <span className={cn("block text-muted", desktop ? "text-12" : "text-11")}>{n.when}</span>
                        {n.actions && (
                          <span className="mt-1.5 flex gap-2">
                            <Button size={34} onClick={() => act(n, 0)}>
                              {n.actions[0]}
                            </Button>
                            <Button size={34} variant="outline" onClick={() => act(n, 1)}>
                              {n.actions[1]}
                            </Button>
                          </span>
                        )}
                      </span>
                      {n.unread && (
                        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-unread-dot">
                          <span className="sr-only">Unread</span>
                        </span>
                      )}
                    </Row>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}

/** Phone 36px; desktop 40px, round, 13px text. */
export function MarkAllRead({ desktop }: { desktop?: boolean }) {
  const { markAllRead } = useActions();
  return (
    <Button size={desktop ? 40 : 36} variant="soft" radius="full" textSize={desktop ? 13 : undefined} onClick={markAllRead}>
      Mark all read
    </Button>
  );
}

export function NotificationsScreen() {
  return (
    <AppShell
      phone={
        <div className="flex h-dvh flex-col">
          <SubpageHeader title="Notifications" fallback="/" right={<MarkAllRead />} />
          <main className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-5 pb-6">
            <NotificationList />
          </main>
        </div>
      }
      desktop={
        <DesktopSubpage active="home" title="Notifications" fallback="/" width={760} right={<MarkAllRead desktop />}>
          <NotificationList surface="desktop" />
        </DesktopSubpage>
      }
    />
  );
}
