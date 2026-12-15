"use client";

import Link from "next/link";
import { useState } from "react";
import { AddAvatar, Avatar, Button, EmptyState, ProgressBar, TaskRow } from "@/components/ui";
import { AppShell, PageTitle, PhoneBody, SectionTitle } from "@/components/screens/AppShell";
import { useActions, usePartners, useSent, useSettings } from "@/lib/data/store";
import type { Partner } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { InviteCard, InviteLinkRow, useCopyInvite } from "./Invite";

export function FriendsScreen({ empty }: { empty: boolean }) {
  return <AppShell tab="friends" phone={empty ? <EmptyFriendsPhone /> : <FriendsPhone />} />;
}

/** Today's tasks for a partner, with "Busy" in place of names for busy-only partners. */
export function partnerToday(p: Partner) {
  const tasks = p.week[0]?.tasks ?? [];
  return {
    tasks: p.shareLevel === "busy" ? tasks.map((t) => ({ ...t, title: "Busy", color: "#B8B8BE" })) : tasks,
    done: tasks.filter((t) => t.done).length,
    total: tasks.length,
  };
}

/** Nudge / Cheer buttons. After sending, the button says so and can't be sent again today. */
export function ReactionButtons({ partner, size = 40 }: { partner: Partner; size?: 40 | 42 }) {
  const sent = useSent()[partner.id] ?? {};
  const { send } = useActions();
  const first = partner.name.split(" ")[0];
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button
        size={size}
        variant="soft"
        textSize={13}
        onClick={() => send(partner.id, "nudge")}
        disabled={sent.nudge}
        aria-label={`${sent.nudge ? "Nudge sent" : "Send a nudge"}, ${first}`}
      >
        {sent.nudge ? "Nudge sent" : "Send a nudge"}
      </Button>
      <Button
        size={size}
        textSize={13}
        onClick={() => send(partner.id, "cheer")}
        disabled={sent.cheer}
        aria-label={`${sent.cheer ? "Cheer sent" : "Cheer them on"}, ${first}`}
      >
        {sent.cheer ? "Cheer sent" : "Cheer them on"}
      </Button>
    </div>
  );
}

function PartnerCard({ partner, open, onToggle }: { partner: Partner; open: boolean; onToggle: () => void }) {
  const today = partnerToday(partner);
  const panelId = `partner-${partner.id}`;
  return (
    <div className={cn("overflow-hidden rounded-18 border-[1.5px]", open ? "border-primary" : "border-divider")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-center gap-3 bg-white px-3.5 py-3 text-left"
      >
        <Avatar name={partner.name} color={partner.color} decorative />
        <span className="flex min-w-0 flex-1 flex-col gap-1.25">
          <span className="flex justify-between text-14 font-medium">
            <span>{partner.name}</span>
            <span className="text-12 font-normal text-muted">
              {today.done} of {today.total} done
            </span>
          </span>
          <ProgressBar
            value={today.total ? today.done / today.total : 0}
            color={partner.color}
            label={`${partner.name}: ${today.done} of ${today.total} done`}
          />
          <span className="text-11 text-muted">
            {partner.streak}-day streak · {partner.status}
          </span>
        </span>
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-2 bg-white px-3.5 pt-1 pb-3.5">
          <div className="text-12 font-medium text-muted">Today&apos;s schedule</div>
          {today.tasks.map((t, i) => (
            <TaskRow key={i} variant="partner" time={t.time} title={t.title} color={t.color} done={t.done} />
          ))}
          <Link href={`/friends/${partner.id}`} className="mt-0.5 text-13 font-medium text-accent">
            See their full week
          </Link>
          <div className="mt-1.5">
            <ReactionButtons partner={partner} />
          </div>
        </div>
      )}
    </div>
  );
}

function FriendsPhone() {
  const partners = usePartners();
  const [open, setOpen] = useState<string | null>(partners[0]?.id ?? null);
  return (
    <PhoneBody className="gap-5.5 pt-6 pb-5">
      <PageTitle title="Friends" subtitle="Keep each other on track" />
      <InviteCard />
      <section className="flex flex-col gap-2.5">
        <SectionTitle title={`Your partners · ${partners.length}`} />
        {partners.map((p) => (
          <PartnerCard key={p.id} partner={p} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} />
        ))}
      </section>
    </PhoneBody>
  );
}

const STEPS = [
  { title: "Send your link", body: "By WhatsApp, text or anywhere you chat." },
  { title: "They join and choose what to share", body: "Task names, or just busy and free." },
  { title: "Check in on each other", body: "See progress, send a cheer or a nudge." },
];

/** First run, no partners yet (EmptyFriends). */
export function EmptyFriendsPhone() {
  const { name } = useSettings();
  const { copied, copy, share } = useCopyInvite();
  return (
    <PhoneBody className="gap-6 pt-6 pb-5">
      <PageTitle title="Friends" subtitle="Keep each other on track" />
      <EmptyState
        size="lg"
        picture={
          <div className="flex items-center">
            <span
              aria-hidden="true"
              className="flex size-18 items-center justify-center rounded-full bg-chip text-26 font-semibold shadow-avatar-gap"
            >
              {name.charAt(0)}
            </span>
            <AddAvatar />
          </div>
        }
        title="Plans stick better with a partner"
        body="Invite someone you trust. You'll see each other's day and can cheer each other on."
      />
      <ol className="flex flex-col gap-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="flex size-7.5 shrink-0 items-center justify-center rounded-full bg-chip text-13 font-semibold"
            >
              {i + 1}
            </span>
            <div className="pt-1">
              <div className="text-14 font-medium">{s.title}</div>
              <div className="text-12 leading-[1.5] text-muted">{s.body}</div>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2.5">
        <InviteLinkRow tone="surface" copied={copied} onCopy={copy} />
        <Button size={52} fullWidth onClick={share}>
          Share invite link
        </Button>
      </div>
    </PhoneBody>
  );
}
