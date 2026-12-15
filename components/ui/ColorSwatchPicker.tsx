"use client";

import { cn } from "@/lib/utils/cn";
import { colorName } from "@/lib/utils/color";
import { PlusIcon } from "./icons";

/**
 * Pick one colour.
 * - "row": 34px swatches 14px apart, plus an optional dashed "Custom colour" button (Add task sheet)
 * - "grid": 6 columns, square swatches filling the width (Task colours palette); 10px gaps,
 *   12px on desktop (`wide`)
 * The selected swatch gets a white gap and a ring in its own colour (allowed by the spec).
 */
type Props = {
  label: string;
  colors: readonly string[];
  value: string;
  onChange: (hex: string) => void;
  layout?: "row" | "grid";
  wide?: boolean;
  /** Shows the dashed + button after the swatches (row layout only). */
  onCustom?: () => void;
  /** Accessible names; defaults to the palette name ("Blue"). */
  names?: readonly string[];
};

export function ColorSwatchPicker({ label, colors, value, onChange, layout = "row", wide, onCustom, names }: Props) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(layout === "row" ? "flex flex-wrap gap-3.5" : cn("grid grid-cols-6", wide ? "gap-3" : "gap-2.5"))}
    >
      {colors.map((hex, i) => {
        const selected = hex.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={names?.[i] ?? colorName(hex)}
            onClick={() => onChange(hex)}
            className={cn("rounded-full", layout === "row" ? "size-8.5" : "aspect-square w-full")}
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
          className="flex size-8.5 items-center justify-center rounded-full border-[1.5px] border-dashed border-checkbox-ring bg-white text-muted"
        >
          <PlusIcon size={14} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}
