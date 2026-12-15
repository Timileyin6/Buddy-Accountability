"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { SubpageHeader } from "@/components/screens/BackButton";
import { useActions, useNotifications } from "@/lib/data/store";
import type { AppNotification } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";

/**
 * What the inline buttons do: Start opens the task's focus timer, Plan it opens the
 * assistant; Snooze and Not now just put the notification away (sending a reminder again
 * 15 minutes later arrives with real notifications in Phase 11).
 */
function useNotificationAction() {
  const router = useRouter();
  const { actOnNotification } = useActions();
  return (n: AppNotification, which: 0 | 1) => {
    actOnNotification(n.id);
    const label = n.actions?.[which];
    if (label === "Start" && n.taskId) router.push(`/tasks/${n.taskId}/focus`);
    if (label === "Plan it") router.push("/?assistant=1");
  };
}

export function NotificationList({ surface = "phone" }: { surface?: "phone" | "desktop" }) {
  const items = useNotifications();
  const act = useNotificationAction();
  const groups = (["Today", "Earlier"] as const).map((g) => ({ title: g, items: items.filter((n) => n.group === g) }));
  const desktop = surface === "desktop";

  return (
    <>
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="flex flex-col gap-2">
              <h2 className="text-12 font-semibold tracking-[0.5px] text-muted uppercase">{g.title}</h2>
              <ul className="flex flex-col gap-2">
                {g.items.map((n) => (
                  <li key={n.id} className={cn("flex gap-3 rounded-18 p-3.5", n.unread ? "bg-surface" : "bg-white", desktop && "items-start gap-3.5 px-4.5 py-4")}>
                    <span
                      aria-hidden="true"
                      className={cn("flex size-10 shrink-0 items-center justify-center rounded-full text-14 font-semibold", !n.color && "bg-chip")}
                      style={n.color ? { background: tint(n.color, "avatar") } : undefined}
                    >
                      {n.mark}
                    </span>
                    <div className="flex flex-1 flex-col gap-1">
                      <p className="text-14 leading-[1.45]">{n.text}</p>
                      <p className="text-11 text-muted">{n.when}</p>
                      {n.actions && (
                        <div className="mt-1.5 flex gap-2">
                          <Button size={34} onClick={() => act(n, 0)}>
                            {n.actions[0]}
                          </Button>
                          <Button size={34} variant="outline" onClick={() => act(n, 1)}>
                            {n.actions[1]}
                          </Button>
                        </div>
                      )}
                    </div>
                    {n.unread && (
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-unread-dot">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}

export function MarkAllRead() {
  const { markAllRead } = useActions();
  return (
    <Button size={36} variant="soft" onClick={markAllRead}>
      Mark all read
    </Button>
  );
}

export function NotificationsScreen() {
  return (
    <div className="flex h-dvh flex-col">
      <SubpageHeader title="Notifications" fallback="/" right={<MarkAllRead />} />
      <main className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-5 pb-6">
        <NotificationList />
      </main>
    </div>
  );
}
