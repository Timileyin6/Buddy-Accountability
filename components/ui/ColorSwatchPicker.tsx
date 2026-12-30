"use client";

import type { KeyboardEvent } from "react";
import { cn } from "@/lib/utils/cn";
import { colorName } from "@/lib/utils/color";
import { PlusIcon } from "./icons";

/**
 * Pick one colour.
 * - "row": 34px swatches 14px apart, plus an optional dashed "Custom colour" button (Add task sheet)
 * - "grid": 6 columns, square swatches filling the width (Task colours palette); 10px gaps,
 *   12px on desktop (`wide`)
 * Like any radio group: Tab reaches the chosen colour, the arrow keys move the choice.
 * The selected swatch gets a white gap and a ring in its own colour (allowed by the spec).
 */
type Props = {
  label: string;
  colors: readonly string[];
  value: string;
  onChange: (hex: string, index: number) => void;
  /** Which swatch is chosen, when two may have the same colour (two categories). Otherwise `value` decides. */
  selectedIndex?: number;
  layout?: "row" | "grid";
  wide?: boolean;
  /** Shows the dashed + button after the swatches (row layout only). */
  onCustom?: () => void;
  /** Accessible names; defaults to the palette name ("Blue"). */
  names?: readonly string[];
};

export function ColorSwatchPicker({ label, colors, value, onChange, selectedIndex, layout = "row", wide, onCustom, names }: Props) {
  const chosen = selectedIndex ?? colors.findIndex((hex) => hex.toLowerCase() === value.toLowerCase());

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = (i + move + colors.length) % colors.length;
    e.currentTarget.parentElement?.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
    onChange(colors[next], next);
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(layout === "row" ? "flex flex-wrap gap-3.5" : cn("grid grid-cols-6", wide ? "gap-3" : "gap-2.5"))}
    >
      {colors.map((hex, i) => {
        const selected = i === chosen;
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (chosen < 0 && i === 0) ? 0 : -1}
            aria-label={names?.[i] ?? colorName(hex)}
            onClick={() => onChange(hex, i)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn("tap rounded-full", layout === "row" ? "size-8.5" : "aspect-square w-full")}
            style={{
              background: hex,
              boxShadow: selected ? `0 0 0 3px #FFFFFF, 0 0 0 5px ${hex}` : "none",
            }}
          />
        );
      })}
      {layout === "row" && onCustom && (
        <button
          type="button"
          aria-label="Custom colour"
          onClick={onCustom}
          className="tap flex size-8.5 items-center justify-center rounded-full border-[1.5px] border-dashed border-checkbox-ring bg-white text-muted"
        >
          <PlusIcon size={14} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}
