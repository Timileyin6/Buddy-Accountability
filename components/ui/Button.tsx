import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/**
 * Text button. Sizes are the heights used in the designs; each height comes with the
 * radius, padding and text style the designs pair with it. `radius`, `textSize` and
 * `weight` override those defaults where a design differs (e.g. the round "Edit" button).
 */
export type ButtonVariant = "primary" | "outline" | "soft" | "white" | "danger" | "dangerText";
export type ButtonSize = 32 | 34 | 36 | 38 | 40 | 42 | 44 | 46 | 48 | 50 | 52 | 54;
type Radius = 9 | 10 | 12 | 14 | 16 | "full";
type TextSize = 12 | 13 | 14 | 15;
type Weight = "normal" | "medium" | "semibold";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-white",
  outline: "border-[1.5px] border-border bg-white text-primary",
  soft: "bg-chip text-primary",
  white: "bg-white text-primary",
  danger: "bg-danger-bg text-danger",
  dangerText: "bg-white text-danger",
};

const SIZE: Record<ButtonSize, { h: string; px: string; radius: Radius; text: TextSize; weight: Weight }> = {
  32: { h: "h-8", px: "px-3", radius: 9, text: 12, weight: "normal" },
  34: { h: "h-8.5", px: "px-3.5", radius: 10, text: 12, weight: "medium" },
  36: { h: "h-9", px: "px-3", radius: "full", text: 12, weight: "medium" },
  38: { h: "h-9.5", px: "px-3.5", radius: 10, text: 13, weight: "medium" },
  40: { h: "h-10", px: "px-4", radius: 12, text: 13, weight: "medium" },
  42: { h: "h-10.5", px: "px-4", radius: 12, text: 13, weight: "medium" },
  44: { h: "h-11", px: "px-4", radius: 14, text: 14, weight: "medium" },
  46: { h: "h-11.5", px: "px-4", radius: 14, text: 14, weight: "medium" },
  48: { h: "h-12", px: "px-5", radius: 14, text: 14, weight: "medium" },
  50: { h: "h-12.5", px: "px-4", radius: 14, text: 14, weight: "medium" },
  52: { h: "h-13", px: "px-4.5", radius: 16, text: 15, weight: "semibold" },
  54: { h: "h-13.5", px: "px-5", radius: 16, text: 15, weight: "semibold" },
};

const RADIUS: Record<Radius, string> = {
  9: "rounded-9",
  10: "rounded-10",
  12: "rounded-12",
  14: "rounded-14",
  16: "rounded-16",
  full: "rounded-full",
};
const TEXT: Record<TextSize, string> = { 12: "text-12", 13: "text-13", 14: "text-14", 15: "text-15" };
const WEIGHT: Record<Weight, string> = { normal: "font-normal", medium: "font-medium", semibold: "font-semibold" };

type Common = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  radius?: Radius;
  textSize?: TextSize;
  weight?: Weight;
  fullWidth?: boolean;
  /** Replaces the size's side padding, e.g. "px-5.5" (only where a design differs). */
  padding?: string;
  /** Icon shown before the label (8px gap, as in "Share invite link"). */
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
};

type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink = Common & { href: string; onClick?: () => void };

export function buttonClasses({
  variant = "primary",
  size = 44,
  radius,
  textSize,
  weight,
  fullWidth,
  padding,
  className,
}: Omit<Common, "children" | "icon">): string {
  const s = SIZE[size];
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap",
    "disabled:cursor-not-allowed disabled:opacity-40",
    VARIANT[variant],
    s.h,
    size < 44 && "tap",
    padding ?? s.px,
    RADIUS[radius ?? s.radius],
    TEXT[textSize ?? s.text],
    WEIGHT[weight ?? s.weight],
    fullWidth && "w-full",
    className,
  );
}

export function Button(props: AsButton | AsLink) {
  const { variant, size, radius, textSize, weight, fullWidth, padding, icon, className, children, ...rest } = props;
  const classes = buttonClasses({ variant, size, radius, textSize, weight, fullWidth, padding, className });

  if (rest.href !== undefined) {
    return (
      <Link href={rest.href} onClick={rest.onClick} className={classes}>
        {icon}
        {children}
      </Link>
    );
  }
  const { type = "button", ...buttonProps } = rest as Omit<AsButton, keyof Common>;
  return (
    <button type={type} className={classes} {...buttonProps}>
      {icon}
      {children}
    </button>
  );
}
