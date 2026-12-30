"use client";

import { cn } from "@/lib/utils/cn";

/** 48×28 switch. Black when on, #D9D9DE when off, white knob with a small shadow. */
type Props = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function Toggle({ label, checked, onChange, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "tap flex h-7 w-12 shrink-0 rounded-14 p-0.75 disabled:cursor-not-allowed disabled:opacity-40",
        checked ? "justify-end bg-primary" : "justify-start bg-toggle-off",
      )}
    >
      <span aria-hidden="true" className="size-5.5 rounded-full bg-white shadow-knob" />
    </button>
  );
}
