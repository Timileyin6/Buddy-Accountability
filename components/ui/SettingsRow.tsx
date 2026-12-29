"use client";

import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { ChevronRightIcon } from "./icons";
import { Toggle } from "./Toggle";

/**
 * Settings rows.
 * - Inside <SettingsGroup> (grey card, Settings screen): a value with a chevron, or a toggle,
 *   with an optional grey hint under the label. `desktop` (DesktopSettings): 18px sides, 8px under
 *   the heading, 57px rows (56 + divider) and 12px hints; the rows read it from the group.
 * - variant "list" (Profile): plain 53px rows (52 + the divider, as the design renders) with a
 *   value or extra content on the right. Rows in a group are 55px (54 + divider) for the same reason.
 */
const DesktopGroup = createContext(false);

export function SettingsGroup({ title, desktop = false, children }: { title: string; desktop?: boolean; children: ReactNode }) {
  return (
    <section className={cn("flex flex-col", desktop ? "gap-2" : "gap-1.5")}>
      <h2 className="text-12 font-semibold tracking-[0.5px] text-muted uppercase">{title}</h2>
      <div
        className={cn(
          "rounded-18 bg-surface [&>*:not(:last-child)]:border-b [&>*:not(:last-child)]:border-grid-e9",
          desktop ? "px-4.5" : "px-4",
        )}
      >
        <DesktopGroup.Provider value={desktop}>{children}</DesktopGroup.Provider>
      </div>
    </section>
  );
}

type Base = { label: string; hint?: string };
type ValueRow = Base & { kind: "value"; value?: string; href?: string; onClick?: () => void };
type ToggleRow = Base & { kind: "toggle"; checked: boolean; onChange: (checked: boolean) => void };
type ListRow = {
  kind: "list";
  label: string;
  /** Right side: text or e.g. colour dots */
  right?: ReactNode;
  href?: string;
  onClick?: () => void;
  tone?: "default" | "signOut";
};

export function SettingsRow(props: ValueRow | ToggleRow | ListRow) {
  const desktop = useContext(DesktopGroup);
  if (props.kind === "list") {
    const cls = cn(
      "flex h-13.25 w-full items-center justify-between border-b border-divider text-left text-14 last:border-b-0",
      props.tone === "signOut" && "text-sign-out",
    );
    const right =
      typeof props.right === "string" ? <span className="text-13 text-muted">{props.right}</span> : props.right;
    return props.href ? (
      <Link href={props.href} className={cls}>
        {props.label}
        {right}
      </Link>
    ) : (
      <button type="button" onClick={props.onClick} className={cls}>
        {props.label}
        {right}
      </button>
    );
  }

  const text = (
    <span className="flex-1 py-2">
      <span className="block text-14">{props.label}</span>
      {props.hint && (
        <span className={cn("block leading-[1.4] text-muted", desktop ? "text-12" : "text-11")}>{props.hint}</span>
      )}
    </span>
  );

  if (props.kind === "toggle") {
    return (
      <div className={cn("flex items-center gap-3", desktop ? "min-h-14.25" : "min-h-13.75")}>
        {text}
        <Toggle label={props.label} checked={props.checked} onChange={props.onChange} />
      </div>
    );
  }

  const value = (
    <span className="flex items-center gap-1 text-13 text-muted">
      {props.value}
      <ChevronRightIcon size={14} className="shrink-0 text-icon" />
    </span>
  );
  const cls = cn("flex w-full items-center gap-3 text-left", desktop ? "min-h-14.25" : "min-h-13.75");
  return props.href ? (
    <Link href={props.href} className={cls}>
      {text}
      {value}
    </Link>
  ) : (
    <button type="button" onClick={props.onClick} className={cls}>
      {text}
      {value}
    </button>
  );
}

/** Profile list container: a top divider above the rows. */
export function SettingsList({ children }: { children: ReactNode }) {
  return <div className="flex flex-col border-t border-divider">{children}</div>;
}
