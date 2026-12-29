import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";
import { Button } from "./Button";

/**
 * A chat message.
 * - assistant: grey (#F4F4F6) on the phone, white on the desktop panel (which is #FAFAFB)
 * - user: black with white text, on the right
 * An assistant message can carry a proposal: the proposed tasks on their category tint,
 * then Keep / Undo. The assistant never edits directly (DECISIONS #1), so the text
 * before a proposal should read "Here's a plan:".
 */
export type ProposalItem = { when: string; title: string; color: string };

type Props = {
  from: "assistant" | "user";
  surface?: "phone" | "desktop";
  children: ReactNode;
  proposal?: {
    items: ProposalItem[];
    onKeep?: () => void;
    onUndo?: () => void;
    /** Kept: only Undo still works (it puts the calendar back). Undone: both are disabled. */
    status: "pending" | "kept" | "undone";
    /** While Keep or Undo is being saved */
    busy?: boolean;
  };
};

// The designs' max-widths leave out the 14px side padding (content-box), hence "+ 28px".
export function ChatBubble({ from, surface = "phone", children, proposal }: Props) {
  const desktop = surface === "desktop";

  if (from === "user") {
    return (
      <div
        className={cn(
          "self-end rounded-[18px_18px_6px_18px] bg-primary px-3.5 py-3 text-14 text-white",
          desktop ? "max-w-[calc(88%+28px)] leading-[1.55]" : "max-w-[calc(82%+28px)] leading-[1.5]",
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col self-start rounded-[18px_18px_18px_6px] px-3.5 py-3 text-14",
        desktop ? "gap-2 bg-white leading-[1.55]" : "gap-2.5 bg-bubble leading-[1.5]",
        proposal ? (desktop ? "max-w-[calc(92%+28px)]" : "max-w-[calc(86%+28px)]") : desktop ? "max-w-[calc(88%+28px)]" : "max-w-[calc(82%+28px)]",
      )}
    >
      <span className="whitespace-pre-line">{children}</span>
      {proposal && (
        <>
          <ul className={cn("flex flex-col", desktop ? "gap-2" : "gap-1.5")}>
            {proposal.items.map((item, i) => (
              <li
                key={i}
                className="rounded-10 px-2.5 py-2 text-13"
                style={{ background: tint(item.color, "block") }}
              >
                <b className="font-semibold">{item.when}</b> · {item.title}
              </li>
            ))}
          </ul>
          <div className="mt-1 flex gap-2">
            <Button size={32} onClick={proposal.onKeep} disabled={proposal.busy || proposal.status !== "pending"}>
              Keep
            </Button>
            <Button size={32} variant="soft" onClick={proposal.onUndo} disabled={proposal.busy || proposal.status === "undone"}>
              Undo
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
