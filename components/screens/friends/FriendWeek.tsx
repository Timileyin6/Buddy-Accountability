"use client";

import { useState } from "react";
import { BottomSheet, CheckMark, EmptyState, IconButton, MoreIcon, SegmentedControl, Button } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { BackButton } from "@/components/screens/BackButton";
import { visibleTasks } from "@/lib/data/partners";
import { useActions, usePartners } from "@/lib/data/store";
import type { Partner, PartnerTask, ShareLevel } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";
import { FriendsDesktop } from "./FriendsDesktop";
import { ReactionButtons } from "./FriendsScreen";

/** The 7-day strip: tap a day to see its tasks. The selected day is black. */
export function WeekStrip({
  partner,
  selected,
  onSelect,
  size = "phone",
}: {
  partner: Partner;
  selected: number;
  onSelect: (i: number) => void;
  size?: "phone" | "desktop";
}) {
  const desktop = size === "desktop";
  return (
    <div role="group" aria-label={`${partner.name}'s week`} className={cn("grid grid-cols-7", desktop ? "gap-2" : "gap-1.5")}>
      {partner.week.map((d, i) => {
        const on = i === selected;
        const done = d.tasks.filter((t) => t.done).length;
        const pct = desktop ? (partner.weekProgress[i] ?? 0) / 100 : d.tasks.length ? done / d.tasks.length : 0;
        return (
          <button
            key={d.date}
            type="button"
            aria-pressed={on}
            aria-label={`${d.dow} ${d.date}, ${done} of ${d.tasks.length} done`}
            onClick={() => onSelect(i)}
            className={cn(
              "flex flex-col items-center",
              desktop ? "gap-1.5 rounded-14 py-2.5" : "gap-1 rounded-14 py-2",
              on ? "bg-primary text-white" : "bg-surface text-primary",
            )}
          >
            <span className={cn("opacity-75", desktop ? "text-11" : "text-10")}>{desktop ? d.dow : d.dow.charAt(0)}</span>
            <span className={cn("font-semibold", desktop ? "text-15" : "text-14")}>{d.date}</span>
            <span
              aria-hidden="true"
              className={cn(
                "block overflow-hidden",
                desktop ? "h-1.25 w-3/5 rounded-[3px]" : "h-1 w-5.5 rounded-[2px]",
                on ? "bg-white/25" : "bg-grid-e2",
              )}
            >
              <span className="block h-full" style={{ width: `${Math.round(pct * 100)}%`, background: on ? "#FFFFFF" : partner.color }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** One of the partner's tasks on its tint, with a round check. Desktop: check · time · title on one line. */
export function PartnerTaskCard({ t, size = "phone" }: { t: PartnerTask; size?: "phone" | "desktop" }) {
  if (size === "desktop") {
    return (
      <div className="flex items-center gap-3 rounded-14 px-3.5 py-2.75" style={{ background: tint(t.color, "partnerRow") }}>
        <CheckMark shape="task" checked={t.done} />
        <span className="sr-only">{t.done ? "Done:" : "To do:"}</span>
        <span className="w-18.5 shrink-0 text-12 text-secondary">{t.time}</span>
        <span className="flex-1 text-14 font-medium">{t.title}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-14 px-3.5 py-3" style={{ background: tint(t.color, "partnerRow") }}>
      <CheckMark shape="task" checked={t.done} large />
      <span className="sr-only">{t.done ? "Done:" : "To do:"}</span>
      <div className="flex-1">
        <div className="text-14 font-medium">{t.title}</div>
        <div className="text-12 text-secondary">{t.time}</div>
      </div>
    </div>
  );
}

/**
 * "Shared goal · Gym 4 times this week" with your and their progress.
 * Desktop: the goal on its own line, your bar black and theirs in their colour.
 */
export function SharedGoal({ partner, size = "phone" }: { partner: Partner; size?: "phone" | "desktop" }) {
  const g = partner.goal;
  const first = partner.name.split(" ")[0];
  const desktop = size === "desktop";
  const rows: [string, number, string][] = [
    ["You", g.you, desktop ? "var(--color-primary)" : g.color],
    [first, g.them, desktop ? partner.color : g.color],
  ];
  return (
    <section className={cn("flex flex-col rounded-18 bg-surface", desktop ? "gap-3 p-4.5" : "gap-2.5 p-4")}>
      {desktop ? (
        <>
          <h2 className="text-14 font-semibold">Shared goal</h2>
          <p className="text-13 text-secondary">{g.title}</p>
        </>
      ) : (
        <h2 className="text-14 font-semibold">Shared goal · {g.title}</h2>
      )}
      {rows.map(([who, n, color]) => (
        <div key={who} className="flex items-center gap-2.5 text-12">
          <span className="w-10">{who}</span>
          <span
            role="progressbar"
            aria-label={`${who}: ${n} of ${g.target}`}
            aria-valuemin={0}
            aria-valuemax={g.target}
            aria-valuenow={n}
            className="h-2 flex-1 overflow-hidden rounded-full bg-white"
          >
            <span className="block h-full" style={{ width: `${(n / g.target) * 100}%`, background: color }} />
          </span>
          <span className="w-6 text-right">
            {n}/{g.target}
          </span>
        </div>
      ))}
    </section>
  );
}

/** "…" → what this partner can see (DECISIONS #5: each partner can be changed on their own). */
export function ShareSheet({ partner, open, onClose }: { partner: Partner; open: boolean; onClose: () => void }) {
  const { setPartnerShare } = useActions();
  const first = partner.name.split(" ")[0];
  return (
    <BottomSheet open={open} onClose={onClose} title={`What ${first} sees`}>
      <div className="flex flex-col gap-3.5 rounded-20 bg-surface p-4.5">
        <SegmentedControl<ShareLevel>
          size="dark"
          label={`What ${first} sees`}
          options={[
            { value: "full", label: "Task names" },
            { value: "busy", label: "Busy or free only" },
          ]}
          value={partner.shareLevel}
          onChange={(v) => setPartnerShare(partner.id, v)}
        />
        <p className="text-12 text-muted">Tasks you mark as private are never shown.</p>
      </div>
      <Button size={52} fullWidth onClick={onClose}>
        Done
      </Button>
    </BottomSheet>
  );
}

export function FriendWeek({ id }: { id: string }) {
  const partner = usePartners().find((p) => p.id === id);
  if (!partner) {
    return (
      <div className="flex h-dvh items-center justify-center p-5">
        <EmptyState title="This partner isn't here any more" body="They may have been removed." actions={<Button href="/friends" size={46}>Back to Friends</Button>} />
      </div>
    );
  }
  // Desktop: the Friends page with this partner chosen (DECISIONS → Missing screens).
  return <AppShell phone={<FriendWeekPhone partner={partner} />} desktop={<FriendsDesktop empty={false} selected={id} />} />;
}

function FriendWeekPhone({ partner }: { partner: Partner }) {
  const [day, setDay] = useState(0);
  const [menu, setMenu] = useState(false);
  const cur = partner.week[day];
  const tasks = visibleTasks(partner, cur.tasks);
  const done = cur.tasks.filter((t) => t.done).length;
  const first = partner.name.split(" ")[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-col gap-4.5 px-5 pt-5">
        <div className="flex justify-between">
          <BackButton fallback="/friends" />
          <IconButton label="More options" size={40} onClick={() => setMenu(true)}>
            <MoreIcon size={18} />
          </IconButton>
        </div>
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="flex size-15 items-center justify-center rounded-full text-22 font-semibold"
            style={{ background: tint(partner.color, "avatar") }}
          >
            {partner.name.charAt(0)}
          </span>
          <div className="flex-1">
            <h1 className="text-22 font-semibold">{partner.name}</h1>
            <p className="text-13 text-muted">
              {partner.streak}-day streak · partners since {partner.since}
            </p>
          </div>
        </div>
        <WeekStrip partner={partner} selected={day} onSelect={setDay} />
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-16 font-semibold">{day === 0 ? "Today" : `${cur.dow}, Dec ${cur.date}`}</h2>
          <span className="text-12 text-muted">
            {done} of {cur.tasks.length} done
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {tasks.length === 0 && <p className="text-14 text-muted">Nothing planned.</p>}
          {tasks.map((t, i) => (
            <PartnerTaskCard key={i} t={t} />
          ))}
        </div>
        <SharedGoal partner={partner} />
      </main>

      <footer className="border-t border-divider px-5 pt-3 pb-7">
        <ReactionButtons partner={partner} size={52} cheerLabel={`Cheer ${first} on`} />
      </footer>
      <ShareSheet partner={partner} open={menu} onClose={() => setMenu(false)} />
    </div>
  );
}

