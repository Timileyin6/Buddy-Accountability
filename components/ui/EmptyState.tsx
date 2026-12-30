import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";

/**
 * First-run message: picture, title, text, actions.
 * - size "sm": empty Calendar (16px title, 13px grey text)
 * - size "md": empty Home (18px title), usually `framed` in a dashed card
 * - size "lg": empty Friends (20px title)
 * `page`: the message is the whole page, so its title is the page's main heading.
 */
type Props = {
  picture?: ReactNode;
  title: string;
  body: string;
  actions?: ReactNode;
  size?: "sm" | "md" | "lg";
  framed?: boolean;
  page?: boolean;
};

export function EmptyState({ picture, title, body, actions, size = "sm", framed, page }: Props) {
  const Heading = page ? "h1" : "h2";
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center",
        framed
          ? "gap-4 rounded-22 border-[1.5px] border-dashed border-toggle-off px-5 py-7"
          : size === "lg"
            ? "gap-4 pt-2"
            : "gap-3 px-3 py-2",
      )}
    >
      {picture}
      <div>
        <Heading className={cn("font-semibold", size === "sm" ? "text-16" : size === "md" ? "text-18" : "text-20")}>
          {title}
        </Heading>
        <p
          className={cn(
            "mt-1.5 leading-[1.6]",
            size === "sm" ? "text-13 text-muted" : "text-14 text-secondary",
          )}
        >
          {body}
        </p>
      </div>
      {actions}
    </div>
  );
}

/** Rounded grey tile holding an icon (empty Calendar). */
export function EmptyIconTile({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-18 bg-surface text-muted">
      {children}
    </span>
  );
}

/** The three tinted bars drawn on empty Home. */
export function EmptyBars({ colors }: { colors: readonly [string, string, string] }) {
  const widths = ["80%", "100%", "60%"];
  return (
    <div aria-hidden="true" className="flex w-50 flex-col gap-2">
      {colors.map((c, i) => (
        <span key={i} className="h-3.5 rounded-full" style={{ background: tint(c, "emptyBar"), width: widths[i] }} />
      ))}
    </div>
  );
}
