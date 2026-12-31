"use client";

import Link from "next/link";
import { useState } from "react";
import { AddAvatar, Avatar, Button, EmptyState, ProgressBar, TaskRow } from "@/components/ui";
import { AppShell, PageTitle, PhoneBody, SectionTitle } from "@/components/screens/AppShell";
import { firstName, partnerStatus, partnerToday, progressText } from "@/lib/data/partners";
import { useActions, useNow, usePartners, usePartnersStatus, useSettings } from "@/lib/data/store";
import type { Partner } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { FriendsDesktop } from "./FriendsDesktopLater";
import { InviteCard, InviteLinkRow, useCopyInvite } from "./Invite";

/** For AppShell: partners load after the tasks, and "couldn't load" must not look like "no partners". */
export function usePartnersLoad() {
  const status = usePartnersStatus();
  const { retryPartners } = useActions();
  return { status, problem: "Couldn't load your friends", retry: retryPartners };
}

/** Friends. With no partners yet (or `?empty=1`, the first-run preview) it shows EmptyFriends. */
export function FriendsScreen({ empty: forceEmpty }: { empty: boolean }) {
  const load = usePartnersLoad();
  const partners = usePartners();
  const empty = forceEmpty || partners.length === 0;
  return (
    <AppShell
      tab="friends"
      load={load}
      phone={empty ? <EmptyFriendsPhone /> : <FriendsPhone />}
      desktop={<FriendsDesktop empty={empty} />}
    />
  );
}

/**
 * Nudge / Cheer buttons. After sending, the button says so and can't be sent again today.
 * Size 40 in the Friends list, 52 at the bottom of Friend's week ("Cheer Tolu on"),
 * 44 on desktop Friends (side by side at their own widths, 12px corners).
 */
export function ReactionButtons({
  partner,
  size = 40,
  cheerLabel = "Cheer them on",
}: {
  partner: Partner;
  size?: 40 | 42 | 44 | 52;
  cheerLabel?: string;
}) {
  const sent = partner.sent;
  const { send } = useActions();
  const first = firstName(partner.name);
  const big = size === 52;
  const desktop = size === 44;
  const nudge = sent.nudge ? "Nudge sent" : "Send a nudge";
  const cheer = sent.cheer ? "Cheer sent" : cheerLabel;
  return (
    <div className={desktop ? "flex gap-4" : cn("grid grid-cols-2", big ? "gap-2.5" : "gap-2")}>
      <Button
        size={size}
        variant="soft"
        radius={desktop ? 12 : undefined}
        textSize={big ? 14 : 13}
        weight="medium"
        onClick={() => send(partner.id, "nudge")}
        disabled={sent.nudge}
        aria-label={`${nudge}, ${first}`}
      >
        {nudge}
      </Button>
      <Button
        size={size}
        textSize={big ? 14 : 13}
        weight={big ? "semibold" : "medium"}
        radius={desktop ? 12 : undefined}
        padding={desktop ? "px-4.5" : undefined}
        onClick={() => send(partner.id, "cheer")}
        disabled={sent.cheer}
        aria-label={cheer.includes(first) ? cheer : `${cheer}, ${first}`}
      >
        {cheer}
      </Button>
    </div>
  );
}

function PartnerCard({ partner, open, onToggle }: { partner: Partner; open: boolean; onToggle: () => void }) {
  const today = partnerToday(partner);
  const now = useNow();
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
            <span className="text-12 font-normal text-muted">{progressText(today)}</span>
          </span>
          {today.done !== null && (
            <ProgressBar
              value={today.total ? today.done / today.total : 0}
              color={partner.color}
              label={`${partner.name}: ${progressText(today)}`}
            />
          )}
          <span className="text-11 text-muted">
            {partner.streak}-day streak · {partnerStatus(partner, now)}
          </span>
        </span>
      </button>
      {open && (
        <div id={panelId} className="flex flex-col gap-2 bg-white px-3.5 pt-1 pb-3.5">
          <div className="text-12 font-medium text-muted">Today&apos;s schedule</div>
          {today.tasks.length === 0 && <p className="text-13 text-muted">Nothing planned today.</p>}
          {today.tasks.map((t) => (
            <TaskRow key={t.key} variant="partner" time={t.time} title={t.title} color={t.color} done={t.done} />
          ))}
          <Link href={`/friends/${partner.id}`} className="tap mt-0.5 text-13 font-medium text-accent">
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
  return (
    <PhoneBody className="gap-6 pt-6 pb-5">
      <PageTitle title="Friends" subtitle="Keep each other on track" />
      <EmptyFriendsBody />
    </PhoneBody>
  );
}

/** The empty Friends content under the title; desktop shows the same (it has no design of its own). */
export function EmptyFriendsBody() {
  const { name } = useSettings();
  const { copied, copy, share } = useCopyInvite();
  return (
    <>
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
    </>
  );
}
