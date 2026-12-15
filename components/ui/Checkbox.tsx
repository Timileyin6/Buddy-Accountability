"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { CheckIcon } from "./icons";

/**
 * Checkboxes from the designs.
 * - "task": round 20px, black when done (partner schedules). Often display-only: use `CheckMark`.
 * - "step": 22px rounded square filled with the category colour, inside a full-width row
 *   with the label struck through when done (Task details → Steps).
 * - "filter": 16px rounded square with a coloured ring, filled when on
 *   (desktop calendar → Show categories).
 */

/** `large`: the 22px round check on Friend's week rows. */
type MarkProps = { shape: "task" | "step"; checked: boolean; color?: string; large?: boolean };

/** The box on its own, with no behaviour (e.g. a partner's task that you can only look at). */
export function CheckMark({ shape, checked, color = "#111111", large }: MarkProps) {
  const round = shape === "task";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center",
        round ? (large ? "size-5.5 rounded-full" : "size-5 rounded-full") : "size-5.5 rounded-7",
        !checked && "bg-white shadow-check",
      )}
      style={checked ? { background: color } : undefined}
    >
      <CheckIcon size={round ? 12 : 13} className={checked ? "text-white" : "text-transparent"} />
    </span>
  );
}

type Props = {
  variant: "step" | "filter";
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Category colour: the fill for "step", the ring and fill for "filter". */
  color: string;
  children: ReactNode;
};

export function Checkbox({ variant, checked, onChange, color, children }: Props) {
  if (variant === "step") {
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex min-h-12 w-full items-center gap-3 rounded-14 bg-row px-3.5 text-left"
      >
        <CheckMark shape="step" checked={checked} color={color} />
        <span className={cn("text-14", checked ? "text-icon line-through" : "text-primary")}>{children}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex h-8.5 items-center gap-2.5 px-2 text-left text-13 text-secondary"
    >
      <span
        aria-hidden="true"
        className="size-4 shrink-0 rounded-5"
        style={{ background: checked ? color : "#FFFFFF", boxShadow: `inset 0 0 0 2px ${color}` }}
      />
      {children}
    </button>
  );
}
