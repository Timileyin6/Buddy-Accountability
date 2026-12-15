"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { BackIcon, IconButton, type IconButtonTone } from "@/components/ui";

/**
 * Round Back (or Close) button for screens opened from several places (Task details can be
 * opened from Home, Calendar or Notifications). Goes back in history, or to `fallback` when
 * the page was opened directly.
 */
export function BackButton({
  fallback,
  label = "Back",
  tone = "soft",
  icon,
}: {
  fallback: string;
  label?: string;
  tone?: IconButtonTone;
  icon?: ReactNode;
}) {
  const router = useRouter();
  return (
    <IconButton
      label={label}
      size={40}
      tone={tone}
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
    >
      {icon ?? <BackIcon size={18} />}
    </IconButton>
  );
}

/** Back button and a title on one row (Notifications, Task colours, Settings). */
export function SubpageHeader({
  title,
  subtitle,
  fallback,
  right,
}: {
  title: string;
  subtitle?: string;
  fallback: string;
  right?: ReactNode;
}) {
  return (
    <header className="flex items-center gap-3 p-5">
      <BackButton fallback={fallback} />
      <div className="flex-1">
        <h1 className="text-20 font-semibold">{title}</h1>
        {subtitle && <p className="text-12 text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}
