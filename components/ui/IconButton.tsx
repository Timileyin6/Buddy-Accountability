import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Round icon-only button. `label` is required: it becomes the aria-label.
 * Sizes from the designs: 36 (calendar arrows, close), 40 (back), 44 (bell, avatar link),
 * 46/48 (send), 60 (+5 / End), 84 (play / pause); desktop focus timer 64 and 92.
 */
export type IconButtonSize = 36 | 40 | 44 | 46 | 48 | 60 | 64 | 84 | 92;
export type IconButtonTone = "soft" | "white" | "primary";

const SIZE: Record<IconButtonSize, string> = {
  36: "size-9",
  40: "size-10",
  44: "size-11",
  46: "size-11.5",
  48: "size-12",
  60: "size-15",
  64: "size-16",
  84: "size-21",
  92: "size-23",
};

const TONE: Record<IconButtonTone, string> = {
  soft: "bg-chip text-primary",
  white: "bg-white text-primary",
  primary: "bg-primary text-white",
};

type Common = {
  label: string;
  size?: IconButtonSize;
  tone?: IconButtonTone;
  /** Unread dot (top right), as on the Home bell. */
  dot?: boolean;
  className?: string;
  children: ReactNode;
};
type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "aria-label"> & { href?: undefined };
type AsLink = Common & { href: string };

export function IconButton(props: AsButton | AsLink) {
  const { label, size = 40, tone = "soft", dot, className, children, ...rest } = props;
  const classes = cn(
    "relative inline-flex shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-40",
    SIZE[size],
    size < 44 && "tap",
    TONE[tone],
    className,
  );
  const content = (
    <>
      {children}
      {dot && (
        <span
          aria-hidden="true"
          className="absolute top-2.5 right-2.75 size-2 rounded-full bg-unread-bell shadow-bell-dot"
        />
      )}
    </>
  );
  const name = dot ? `${label} (unread)` : label;

  if (rest.href !== undefined) {
    return (
      <Link href={rest.href} aria-label={name} className={classes}>
        {content}
      </Link>
    );
  }
  const { type = "button", ...buttonProps } = rest as Omit<AsButton, keyof Common>;
  return (
    <button type={type} aria-label={name} className={classes} {...buttonProps}>
      {content}
    </button>
  );
}
