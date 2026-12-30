"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";

/**
 * Chip: a round, tappable pill.
 * - "outline": AI suggestions ("Plan my week"). size "phone" 36px/13px, "desktop" 34px/12px.
 *   With `selected` (true or false) it is a choice, black when chosen (Edit sheet "Repeats").
 * - "quick": Quick start (EmptyHome). Tinted with a dot; black with "added" when selected
 * - "soft": grey pill like "Today" on the phone calendar
 */
type ChipProps = {
  variant?: "outline" | "quick" | "soft";
  size?: "phone" | "desktop";
  /** Category colour for "quick". */
  color?: string;
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
};

export function Chip({ variant = "outline", size = "phone", color, selected, onClick, children }: ChipProps) {
  if (variant === "quick") {
    return (
      <button
        type="button"
        aria-pressed={selected}
        onClick={onClick}
        className={cn(
          "tap flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-13 font-medium",
          selected ? "bg-primary text-white" : "text-primary",
        )}
        style={selected || !color ? undefined : { background: tint(color, "chip") }}
      >
        <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />
        {children}
        {selected && " added"}
      </button>
    );
  }
  if (variant === "soft") {
    return (
      <button type="button" onClick={onClick} className="tap h-9 shrink-0 rounded-full bg-chip px-3 text-13 font-medium">
        {children}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "tap shrink-0 rounded-full border-[1.5px]",
        selected ? "border-primary bg-primary text-white" : "border-border bg-white text-primary",
        size === "desktop" ? "h-8.5 px-3 text-12" : "h-9 px-3.5 text-13",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Category label with a dot.
 * - background "white" on tinted headers (Task details), "tint" on white (focus timer)
 * - "status": the grey "Notifications paused" pill (32px) with a small dot
 * `large`: the desktop focus timer's sizes (tint 30px / 13px text, status 34px).
 * `center`: centred in a column (focus timer); otherwise it keeps its own width at the start.
 */
type PillProps = {
  name: string;
  color: string;
  background?: "white" | "tint" | "status";
  large?: boolean;
  center?: boolean;
};

export function CategoryPill({ name, color, background = "white", large, center }: PillProps) {
  const status = background === "status";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium",
        !status && (center ? "self-center" : "self-start"),
        large ? "px-3.5" : "px-3",
        status ? (large ? "h-8.5 bg-chip text-12" : "h-8 bg-chip text-12") : large ? "h-7.5 text-13" : "h-7 text-12",
        background === "white" && "bg-white",
      )}
      style={background === "tint" ? { background: tint(color, "card") } : undefined}
    >
      <span aria-hidden="true" className={cn("rounded-full", status ? "size-1.5" : "size-2")} style={{ background: color }} />
      {name}
    </span>
  );
}
