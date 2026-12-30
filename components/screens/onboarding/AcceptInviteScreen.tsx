"use client";

import { isSameDay } from "date-fns";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, EmptyState, FormMessage, LoadingBlocks, LoadProblem, SegmentedControl } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { INVITE_PREVIEW } from "@/lib/data/mock";
import { BUSY_COLOR, firstName } from "@/lib/data/partners";
import { timeLabel } from "@/lib/data/format";
import { useActions, useDataStatus, useInviteInfo, useNow, useSettings, useTasks } from "@/lib/data/store";
import type { InviteInfo, ShareLevel } from "@/lib/data/types";
import { tint } from "@/lib/utils/color";

/**
 * Accept invite (/join/<code>). The invitee picks what the inviter will see of their day,
 * for this one partner (DECISIONS #5). Links that can't be used (wrong, expired, already
 * used, your own, or someone you're already partners with) say so instead.
 */
export function AcceptInviteScreen({ code }: { code: string }) {
  const info = useInviteInfo(code);
  const status = useDataStatus();
  // AppShell shows loading, "couldn't load" and signed out.
  if (info === undefined || status !== "ready") return <AppShell phone={<LoadingBlocks />} />;
  if (typeof info === "string") {
    return (
      <main className="flex h-dvh">
        <LoadProblem title="Couldn't open this invite" body={info} onRetry={() => window.location.reload()} />
      </main>
    );
  }
  if (info.state !== "ok") return <InviteProblem info={info} />;
  return <AcceptInvite code={code} inviterId={info.inviterId} inviterName={info.inviterName} inviterColor={info.inviterColor} />;
}

function Problem({ title, body, action }: { title: string; body: string; action?: { label: string; href: string } }) {
  return (
    <main className="flex h-dvh items-center justify-center p-6">
      <EmptyState
        page
        title={title}
        body={body}
        actions={
          <Button href={action?.href ?? "/friends"} size={46}>
            {action?.label ?? "Go to Friends"}
          </Button>
        }
      />
    </main>
  );
}

function InviteProblem({ info }: { info: InviteInfo }) {
  if (info.state === "missing" || info.state === "ok") {
    return <Problem title="This invite link doesn't work" body="Check the link, or ask your friend to send it again." />;
  }
  const first = firstName(info.inviterName);
  switch (info.state) {
    case "expired":
      return <Problem title="This invite has expired" body={`Invite links last 7 days. Ask ${first} for a new one.`} />;
    case "used":
      return <Problem title="This invite was already used" body={`Each link works once. Ask ${first} for a new one.`} />;
    case "own":
      return <Problem title="This is your own invite link" body="Send it to a friend so they can join you." />;
    case "partners":
      return (
        <Problem
          title="You're already partners"
          body={`You and ${first} can already see each other's day.`}
          action={{ label: `See ${first}'s week`, href: `/friends/${info.inviterId}` }}
        />
      );
  }
}

function AcceptInvite({
  code,
  inviterId,
  inviterName,
  inviterColor,
}: {
  code: string;
  inviterId: string;
  inviterName: string;
  inviterColor: string;
}) {
  const router = useRouter();
  const { name } = useSettings();
  const { acceptInvite } = useActions();
  const tasks = useTasks();
  const now = useNow();
  const [share, setShare] = useState<ShareLevel>("full");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string>();
  const first = firstName(inviterName);

  // The preview is your own day (private tasks left out, as the inviter will never see them),
  // or an example when you have nothing today.
  const mine = tasks
    .filter((t) => !t.isPrivate && isSameDay(t.start, now))
    .slice(0, 3)
    .map((t) => ({ time: timeLabel(t.start), title: t.title, color: t.category.color }));
  const preview = (mine.length ? mine : INVITE_PREVIEW).map((p) =>
    share === "busy" ? { ...p, title: "Busy", color: BUSY_COLOR } : p,
  );

  async function join() {
    setJoining(true);
    setError(undefined);
    try {
      await acceptInvite(code, share);
      router.replace(`/friends/${inviterId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't accept the invite. Please try again.");
      setJoining(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-120 flex-col gap-6.5 px-6 pt-14 pb-8">
      <div aria-hidden="true" className="flex items-center justify-center">
        <span
          className="flex size-21 items-center justify-center rounded-full text-30 font-semibold shadow-avatar-gap"
          style={{ background: tint(inviterColor, "avatar") }}
        >
          {inviterName.charAt(0)}
        </span>
        <span className="-ml-4.5 flex size-21 items-center justify-center rounded-full bg-chip text-30 font-semibold shadow-avatar-gap">
          {name.charAt(0)}
        </span>
      </div>

      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-24 leading-[1.3] font-semibold">{first} wants you as an accountability partner</h1>
        <p className="text-14 leading-[1.6] text-secondary">You&apos;ll see each other&apos;s day and can cheer or nudge each other along.</p>
      </div>

      <section className="flex flex-col gap-3.5 rounded-20 bg-surface p-4.5">
        <h2 className="text-13 font-semibold">What {first} will see</h2>
        <SegmentedControl<ShareLevel>
          size="dark"
          label={`What ${first} will see`}
          options={[
            { value: "full", label: "Task names" },
            { value: "busy", label: "Busy or free only" },
          ]}
          value={share}
          onChange={setShare}
        />
        <ul className="flex flex-col gap-2">
          {preview.map((p, i) => (
            <li key={i} className="flex items-center gap-2.5 rounded-12 bg-white px-3 py-2.5 text-13">
              <span className="w-16 text-muted">{p.time}</span>
              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: p.color }} />
              <span>{p.title}</span>
            </li>
          ))}
        </ul>
        <p className="text-12 text-muted">You can change this any time in Settings.</p>
      </section>

      <div className="mt-auto flex flex-col gap-2.5">
        <FormMessage error={error} />
        <Button size={54} fullWidth onClick={join} disabled={joining}>
          {joining ? "Joining…" : "Accept and join"}
        </Button>
        <Button href="/" size={48} variant="white" fullWidth>
          Not now
        </Button>
      </div>
    </main>
  );
}
