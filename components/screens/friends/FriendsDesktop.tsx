"use client";

import { useState } from "react";
import { Avatar, Button, ProgressBar } from "@/components/ui";
import { DesktopFrame, DesktopMain } from "@/components/screens/DesktopFrame";
import { ACTIVITY } from "@/lib/data/mock";
import { partnerToday, visibleTasks } from "@/lib/data/partners";
import { useInviteLink, usePartners } from "@/lib/data/store";
import type { Partner } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { PartnerTaskCard, SharedGoal, WeekStrip } from "./FriendWeek";
import { EmptyFriendsBody, ReactionButtons } from "./FriendsScreen";
import { useCopyInvite } from "./Invite";

/**
 * DesktopFriends: partners on the left, the chosen partner's week on the right
 * (DECISIONS: Friend's week = the right side of DesktopFriends). `selected` comes from
 * /friends/[id]; otherwise the first partner is shown.
 */
export function FriendsDesktop({ empty, selected }: { empty: boolean; selected?: string }) {
  const partners = usePartners();
  const [chosen, setChosen] = useState(selected ?? partners[0]?.id);
  const partner = partners.find((p) => p.id === chosen) ?? partners[0];

  return (
    <DesktopFrame active="friends">
      <DesktopMain className="gap-6 px-9 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-30 font-semibold tracking-[-0.4px]">Friends</h1>
            <p className="mt-0.5 text-14 text-muted">
              {empty || !partner
                ? "Keep each other on track"
                : `${partners.length} accountability partners · keep each other on track`}
            </p>
          </div>
          {!empty && <InviteBar />}
        </div>
        {empty || !partner ? (
          <div className="flex max-w-110 flex-col gap-6">
            <EmptyFriendsBody />
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-6">
            <section aria-label="Your partners" className="flex max-w-90 flex-[1_1_300px] flex-col gap-2.5">
              {partners.map((p) => (
                <PartnerButton key={p.id} partner={p} on={p.id === partner.id} onPick={() => setChosen(p.id)} />
              ))}
              <div className="mt-2 flex flex-col gap-2.5 rounded-18 bg-surface p-4">
                <h2 className="text-13 font-semibold">Recent activity</h2>
                <ul className="flex flex-col gap-2.5">
                  {ACTIVITY.map((a) => (
                    <li key={a} className="text-12 leading-[1.5] text-secondary">
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
            {/* Keyed so the day resets to today when another partner is picked. */}
            <PartnerWeek key={partner.id} partner={partner} />
          </div>
        )}
      </DesktopMain>
    </DesktopFrame>
  );
}

/** The grey bar with the invite link, Copy and "Invite a friend" (share, or copy where there is no share). */
function InviteBar() {
  const { shown } = useInviteLink();
  const { copied, copy, share } = useCopyInvite();
  return (
    <div className="flex items-center gap-2 rounded-14 bg-surface py-1.5 pr-1.5 pl-4">
      <span className="text-13 text-secondary">{shown}</span>
      <Button size={38} variant="white" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </Button>
      <Button size={38} padding="px-4" onClick={share}>
        Invite a friend
      </Button>
    </div>
  );
}

function PartnerButton({ partner, on, onPick }: { partner: Partner; on: boolean; onPick: () => void }) {
  const today = partnerToday(partner);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      className={cn(
        "flex w-full items-center gap-3 rounded-18 border-[1.5px] bg-white px-4 py-3.5 text-left",
        on ? "border-primary" : "border-divider",
      )}
    >
      <Avatar name={partner.name} color={partner.color} decorative />
      <span className="flex min-w-0 flex-1 flex-col gap-1.25">
        <span className="flex justify-between text-14 font-medium">
          {partner.name}
          <span className="text-12 font-normal text-muted">
            {today.done} of {today.total}
          </span>
        </span>
        <ProgressBar
          value={today.total ? today.done / today.total : 0}
          color={partner.color}
          track="ec"
          roundFill={false}
          label={`${partner.name}: ${today.done} of ${today.total} done`}
        />
        <span className="text-11 text-muted">{partner.status}</span>
      </span>
    </button>
  );
}

function PartnerWeek({ partner }: { partner: Partner }) {
  const [day, setDay] = useState(0);
  const cur = partner.week[day];
  const tasks = visibleTasks(partner, cur.tasks);
  return (
    <section
      aria-label={`${partner.name}'s week`}
      className="flex min-w-0 flex-[999_1_460px] flex-col gap-5.5 rounded-24 border-[1.5px] border-divider p-6"
    >
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={partner.name} color={partner.color} size={60} decorative />
        <div className="flex-1">
          <h2 className="text-22 font-semibold">{partner.name}</h2>
          <p className="text-13 text-muted">
            {partner.streak}-day streak · {partner.status}
          </p>
        </div>
        <ReactionButtons partner={partner} size={44} />
      </div>
      <WeekStrip partner={partner} selected={day} onSelect={setDay} size="desktop" />
      <div className="flex flex-wrap gap-6">
        <div className="flex flex-[1_1_300px] flex-col gap-2">
          <h3 className="mb-1 text-15 font-semibold">{day === 0 ? "Today" : `${cur.dow}, Dec ${cur.date}`}</h3>
          {tasks.length === 0 && <p className="text-14 text-muted">Nothing planned.</p>}
          {tasks.map((t, i) => (
            <PartnerTaskCard key={i} t={t} size="desktop" />
          ))}
        </div>
        {/* 240px + its 18px padding each side: the design sizes it without padding. */}
        <div className="flex-[1_1_276px] self-start">
          <SharedGoal partner={partner} size="desktop" />
        </div>
      </div>
    </section>
  );
}
