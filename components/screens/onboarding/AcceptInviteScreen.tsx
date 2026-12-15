"use client";

import { useState } from "react";
import { Button, SegmentedControl } from "@/components/ui";
import { INVITE_PREVIEW, INVITER } from "@/lib/data/mock";
import { visibleTasks } from "@/lib/data/partners";
import { useActions, useSettings } from "@/lib/data/store";
import type { ShareLevel } from "@/lib/data/types";
import { tint } from "@/lib/utils/color";

/**
 * Accept invite (/join/<code>). The invitee picks what the inviter will see of their day,
 * for this one partner (DECISIONS #5). The sample invite is always from Tolu; Phase 10
 * looks the code up.
 */
export function AcceptInviteScreen() {
  const { name } = useSettings();
  const { setPartnerShare } = useActions();
  const [share, setShare] = useState<ShareLevel>("full");
  const first = INVITER.name.split(" ")[0];
  const preview = visibleTasks({ shareLevel: share }, INVITE_PREVIEW);

  return (
    <div className="mx-auto flex min-h-dvh max-w-120 flex-col gap-6.5 px-6 pt-14 pb-8">
      <div aria-hidden="true" className="flex items-center justify-center">
        <span
          className="flex size-21 items-center justify-center rounded-full text-30 font-semibold shadow-avatar-gap"
          style={{ background: tint(INVITER.color, "avatar") }}
        >
          {INVITER.name.charAt(0)}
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
        <Button href="/friends" size={54} fullWidth onClick={() => setPartnerShare("tolu", share)}>
          Accept and join
        </Button>
        <Button href="/" size={48} variant="white" fullWidth>
          Not now
        </Button>
      </div>
    </div>
  );
}
