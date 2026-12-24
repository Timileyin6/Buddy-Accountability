"use client";

import { useState } from "react";
import { Button, ShareIcon } from "@/components/ui";
import { cn } from "@/lib/utils/cn";
import { useInviteLink } from "@/lib/data/store";

/** Copies the invite link; the button reads "Copied" afterwards, as in the design. */
export function useCopyInvite() {
  const { url, ready } = useInviteLink();
  const [copied, setCopied] = useState(false);
  async function copy() {
    if (!ready) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard can be blocked (e.g. no permission); the link is still on screen to copy by hand.
    }
    setCopied(true);
  }
  /** The phone share sheet where there is one, otherwise copy. */
  async function share() {
    if (!ready) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Join me on Buddy", text: "Be my accountability partner on Buddy", url });
        return;
      } catch {
        return; // closed the share sheet
      }
    }
    await copy();
  }
  return { copied, copy, share, ready };
}

/** The link in a box with a Copy button. `tone` is the box colour: white on grey cards, grey on white. */
export function InviteLinkRow({ tone, copied, onCopy }: { tone: "white" | "surface"; copied: boolean; onCopy: () => void }) {
  const { shown, ready } = useInviteLink();
  return (
    <div className={cn("flex items-center gap-2 rounded-14 py-1.5 pr-1.5 pl-3.5", tone === "white" ? "bg-white" : "bg-surface")}>
      <span className="flex-1 truncate text-13 text-secondary" data-testid="invite-link">
        {shown}
      </span>
      <Button size={38} variant={tone === "white" ? "soft" : "white"} onClick={onCopy} disabled={!ready}>
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

/** Friends: the grey "Invite an accountability partner" card. */
export function InviteCard() {
  const { copied, copy, share, ready } = useCopyInvite();
  return (
    <section className="flex flex-col gap-3 rounded-22 bg-surface p-4.5">
      <div>
        <h2 className="text-16 font-semibold">Invite an accountability partner</h2>
        <p className="mt-1 text-13 leading-[1.5] text-secondary">
          Share your link. Once they join, you can see each other&apos;s day.
        </p>
      </div>
      <InviteLinkRow tone="white" copied={copied} onCopy={copy} />
      <Button size={46} fullWidth icon={<ShareIcon size={18} />} onClick={share} disabled={!ready}>
        Share invite link
      </Button>
    </section>
  );
}
