"use client";

import { cn } from "@/lib/utils/cn";

/**
 * Grey track with one selected (white) segment.
 * - "phone": Calendar Year/Month/Week/Day (36px items, 14px track radius)
 * - "large": Sign in / Create account (40px items, 14px text)
 * - "desktop": desktop calendar views and Profile ranges (34px items, 12px track radius)
 * - "dark": Accept invite's white track with a black selected segment (40px items, 13px text)
 * `shadow={false}` drops the small shadow on the selected segment (desktop Profile has none).
 * Widths: the designs give the track's width without its 4px padding, so "320px" is 328px on screen.
 */
type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: "phone" | "large" | "desktop" | "dark";
  shadow?: boolean;
  className?: string;
};

const COLS: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" };

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  size = "phone",
  shadow = true,
  className,
}: Props<T>) {
  const dark = size === "dark";
  const track = size === "desktop" || dark ? "rounded-12" : "rounded-14";
  const item =
    size === "desktop"
      ? "h-8.5 rounded-9 text-13"
      : dark
        ? "h-10 rounded-9 text-13"
        : size === "large"
          ? "h-10 rounded-10 text-14"
          : "h-9 rounded-10 text-13";

  return (
    <div role="group" aria-label={label} className={cn("grid gap-1 p-1", dark ? "bg-white" : "bg-chip", COLS[options.length], track, className)}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              item,
              "tap font-medium",
              dark
                ? selected
                  ? "bg-primary text-white"
                  : "bg-transparent text-secondary"
                : selected
                  ? "bg-white text-primary"
                  : "bg-transparent text-muted",
              selected && shadow && !dark && "shadow-segment",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
