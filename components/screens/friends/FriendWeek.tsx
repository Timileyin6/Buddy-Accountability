"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { BottomSheet, Button, CheckMark, EmptyState, FormMessage, IconButton, MoreIcon, SegmentedControl, TextField } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { BackButton } from "@/components/screens/BackButton";
import { dayProgress, firstName, progressText } from "@/lib/data/partners";
import { useActions, usePartners } from "@/lib/data/store";
import type { Partner, PartnerDay, PartnerTask, ShareLevel } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";
import { FriendsDesktop } from "./FriendsDesktopLater";
import { ReactionButtons, usePartnersLoad } from "./FriendsScreen";

/** "Today", or "Tue, Dec 15". */
export function dayTitle(d: PartnerDay, i: number): string {
  return i === 0 ? "Today" : `${d.dow}, ${d.month} ${d.day}`;
}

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
        const pr = dayProgress(d);
        const pct = pr.done !== null && pr.total ? pr.done / pr.total : 0;
        return (
          <button
            key={d.date}
            type="button"
            aria-pressed={on}
            aria-label={`${d.dow} ${d.day}, ${progressText(pr)}`}
            onClick={() => onSelect(i)}
            className={cn(
              "flex flex-col items-center",
              desktop ? "gap-1.5 rounded-14 py-2.5" : "gap-1 rounded-14 py-2",
              on ? "bg-primary text-white" : "bg-surface text-primary",
            )}
          >
            <span className={cn("opacity-75", desktop ? "text-11" : "text-10")}>{desktop ? d.dow : d.dow.charAt(0)}</span>
            <span className={cn("font-semibold", desktop ? "text-15" : "text-14")}>{d.day}</span>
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

/**
 * One of the partner's tasks on its tint, with a round check. Desktop: check · time · title on one line.
 * A busy-only partner's blocks have no check (whether they are done is not shared).
 */
export function PartnerTaskCard({ t, size = "phone" }: { t: PartnerTask; size?: "phone" | "desktop" }) {
  const check =
    t.done === null ? (
      <span className="sr-only">Busy:</span>
    ) : (
      <>
        <CheckMark shape="task" checked={t.done} large={size === "phone"} />
        <span className="sr-only">{t.done ? "Done:" : "To do:"}</span>
      </>
    );
  if (size === "desktop") {
    return (
      <div className="flex items-center gap-3 rounded-14 px-3.5 py-2.75" style={{ background: tint(t.color, "partnerRow") }}>
        {check}
        <span className="w-18.5 shrink-0 text-12 text-secondary">{t.time}</span>
        <span className="flex-1 text-14 font-medium">{t.title}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-14 px-3.5 py-3" style={{ background: tint(t.color, "partnerRow") }}>
      {check}
      <div className="flex-1">
        <div className="text-14 font-medium">{t.title}</div>
        <div className="text-12 text-secondary">{t.time}</div>
      </div>
    </div>
  );
}

/** A day's task cards, or "Nothing planned." */
export function DayTasks({ day, size = "phone" }: { day: PartnerDay; size?: "phone" | "desktop" }) {
  if (day.tasks.length === 0) return <p className="text-14 text-muted">Nothing planned.</p>;
  return day.tasks.map((t) => <PartnerTaskCard key={t.key} t={t} size={size} />);
}

/**
 * "Shared goal · Gym 4 times this week" with your and their count for this week, a "+1" for
 * yourself (Undo takes one off) and Edit. With no goal yet: a dashed "Set a shared goal".
 * Desktop: the goal on its own line, your bar black and theirs in their colour.
 */
export function SharedGoal({ partner, size = "phone" }: { partner: Partner; size?: "phone" | "desktop" }) {
  const { bumpGoal } = useActions();
  const [editing, setEditing] = useState(false);
  const g = partner.goal;
  const first = firstName(partner.name);
  const desktop = size === "desktop";

  if (!g) {
    return (
      <>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="h-11 w-full rounded-14 border-[1.5px] border-dashed border-(--color-dashed) bg-white text-13 text-secondary"
        >
          + Set a shared goal
        </button>
        <GoalSheet partner={partner} open={editing} onClose={() => setEditing(false)} />
      </>
    );
  }

  const rows: [string, number, string][] = [
    ["You", g.you, desktop ? "var(--color-primary)" : partner.color],
    [first, g.them, partner.color],
  ];
  const full = g.you >= g.target;
  return (
    <section className={cn("flex flex-col rounded-18 bg-surface", desktop ? "gap-3 p-4.5" : "gap-2.5 p-4")}>
      <div className="flex items-start justify-between gap-3">
        {desktop ? (
          <div className="flex flex-col gap-3">
            <h2 className="text-14 font-semibold">Shared goal</h2>
            <p className="text-13 text-secondary">{g.title}</p>
          </div>
        ) : (
          <h2 className="text-14 font-semibold">Shared goal · {g.title}</h2>
        )}
        <button type="button" onClick={() => setEditing(true)} className="tap text-12 font-medium text-muted" aria-label="Edit shared goal">
          Edit
        </button>
      </div>
      {rows.map(([who, n, color]) => (
        <div key={who} className="flex items-center gap-2.5 text-12">
          <span className="w-10 truncate">{who}</span>
          <span
            role="progressbar"
            aria-label={`${who}: ${n} of ${g.target}`}
            aria-valuemin={0}
            aria-valuemax={g.target}
            aria-valuenow={n}
            className="h-2 flex-1 overflow-hidden rounded-full bg-white"
          >
            <span className="block h-full" style={{ width: `${Math.min(1, n / g.target) * 100}%`, background: color }} />
          </span>
          <span className="w-8 text-right">
            {n}/{g.target}
          </span>
        </div>
      ))}
      <div className="flex gap-2">
        <Button size={32} variant="white" weight="medium" onClick={() => bumpGoal(partner.id, 1)} disabled={full} aria-label={full ? "Goal reached this week" : "Add one to your count"}>
          {full ? "Done this week" : "+1"}
        </Button>
        {g.you > 0 && (
          <Button size={32} variant="white" onClick={() => bumpGoal(partner.id, -1)} aria-label="Undo: take one off your count">
            Undo
          </Button>
        )}
      </div>
      <GoalSheet partner={partner} open={editing} onClose={() => setEditing(false)} />
    </section>
  );
}

/** Set, change or delete the shared goal (one per pair; counts start again each week). */
function GoalSheet({ partner, open, onClose }: { partner: Partner; open: boolean; onClose: () => void }) {
  if (!open) return null;
  return <GoalForm partner={partner} onClose={onClose} />;
}

function GoalForm({ partner, onClose }: { partner: Partner; onClose: () => void }) {
  const { setGoal, deleteGoal } = useActions();
  const [title, setTitle] = useState(partner.goal?.title ?? "");
  const [target, setTarget] = useState(String(partner.goal?.target ?? 3));
  const [error, setError] = useState<string>();

  function save(e: FormEvent) {
    e.preventDefault();
    const n = Number(target);
    if (!title.trim()) return setError("Give the goal a name, like “Gym 4 times this week”.");
    if (title.trim().length > 120) return setError("Keep the goal under 120 characters.");
    if (!Number.isInteger(n) || n < 1 || n > 100) return setError("Times this week must be a number from 1 to 100.");
    setGoal(partner.id, title.trim(), n);
    onClose();
  }

  return (
    <BottomSheet open onClose={onClose} title="Shared goal">
      <form onSubmit={save} className="flex flex-col gap-4">
        <p className="text-13 leading-[1.5] text-secondary">
          You and {firstName(partner.name)} each tap +1 when you do it. Counts start again every week.
        </p>
        <TextField label="Goal" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Gym 4 times this week" maxLength={120} autoFocus />
        <TextField label="Times this week" type="number" inputMode="numeric" min={1} max={100} value={target} onChange={(e) => setTarget(e.target.value)} />
        <FormMessage error={error} />
        <Button type="submit" size={52} fullWidth>
          Save goal
        </Button>
        {partner.goal && (
          <Button
            size={48}
            variant="dangerText"
            fullWidth
            onClick={() => {
              deleteGoal(partner.id);
              onClose();
            }}
          >
            Delete goal
          </Button>
        )}
      </form>
    </BottomSheet>
  );
}

/**
 * "…" → what this partner can see of your day (DECISIONS #5: each partner can be changed on
 * their own), and Remove partner, with a confirm step.
 */
export function ShareSheet({
  partner,
  open,
  onClose,
  onRemoved,
}: {
  partner: Partner;
  open: boolean;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const { setPartnerShare, removePartner } = useActions();
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const first = firstName(partner.name);
  const close = () => {
    setConfirming(false);
    onClose();
  };

  if (confirming) {
    return (
      <BottomSheet open={open} onClose={close} title={`Remove ${first}?`}>
        <p className="text-14 leading-[1.6] text-secondary">
          You&apos;ll stop seeing each other&apos;s day, and your shared goal is deleted. You can invite {first} again any time.
        </p>
        <div className="flex flex-col gap-2.5">
          <Button
            size={52}
            variant="danger"
            fullWidth
            disabled={removing}
            onClick={async () => {
              setRemoving(true);
              const ok = await removePartner(partner.id);
              setRemoving(false);
              if (ok) {
                close();
                onRemoved();
              }
            }}
          >
            {removing ? "Removing…" : "Remove partner"}
          </Button>
          <Button size={48} variant="white" fullWidth onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet open={open} onClose={close} title={`What ${first} sees`}>
      <div className="flex flex-col gap-3.5 rounded-20 bg-surface p-4.5">
        <SegmentedControl<ShareLevel>
          size="dark"
          label={`What ${first} sees`}
          options={[
            { value: "full", label: "Task names" },
            { value: "busy", label: "Busy or free only" },
          ]}
          value={partner.myShareLevel}
          onChange={(v) => setPartnerShare(partner.id, v)}
        />
        <p className="text-12 text-muted">Tasks you mark as private are never shown.</p>
      </div>
      <div className="flex flex-col gap-2.5">
        <Button size={52} fullWidth onClick={close}>
          Done
        </Button>
        <Button size={48} variant="dangerText" fullWidth onClick={() => setConfirming(true)}>
          Remove {first} as a partner
        </Button>
      </div>
    </BottomSheet>
  );
}

export function FriendWeek({ id }: { id: string }) {
  const load = usePartnersLoad();
  const partner = usePartners().find((p) => p.id === id);
  if (!partner) {
    if (load.status !== "ready") return <AppShell tab="friends" load={load} phone={null} desktop={null} />;
    return (
      <main className="flex h-dvh items-center justify-center p-5">
        <EmptyState page title="This partner isn't here any more" body="They may have been removed." actions={<Button href="/friends" size={46}>Back to Friends</Button>} />
      </main>
    );
  }
  // Desktop: the Friends page with this partner chosen (DECISIONS → Missing screens).
  return <AppShell phone={<FriendWeekPhone partner={partner} />} desktop={<FriendsDesktop empty={false} selected={id} />} />;
}

function FriendWeekPhone({ partner }: { partner: Partner }) {
  const router = useRouter();
  const [day, setDay] = useState(0);
  const [menu, setMenu] = useState(false);
  const cur = partner.week[day];
  const first = firstName(partner.name);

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
          <h2 className="text-16 font-semibold">{dayTitle(cur, day)}</h2>
          <span className="text-12 text-muted">{progressText(dayProgress(cur))}</span>
        </div>
        <div className="flex flex-col gap-2">
          <DayTasks day={cur} />
        </div>
        <SharedGoal partner={partner} />
      </main>

      <footer className="border-t border-divider px-5 pt-3 pb-7">
        <ReactionButtons partner={partner} size={52} cheerLabel={`Cheer ${first} on`} />
      </footer>
      <ShareSheet partner={partner} open={menu} onClose={() => setMenu(false)} onRemoved={() => router.replace("/friends")} />
    </div>
  );
}
