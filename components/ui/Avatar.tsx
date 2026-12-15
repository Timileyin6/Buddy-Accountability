import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";
import { PlusIcon } from "./icons";

/**
 * A person's initial on a circle. With `color` the circle is that colour's avatar tint (2E),
 * otherwise grey (#F2F2F4), as for your own avatar.
 * Sizes from the designs: 38 (desktop partners), 44 (phone), 60 (desktop Friends), 64 (Profile),
 * 72 (desktop Profile).
 */
export type AvatarSize = 38 | 44 | 60 | 64 | 72;

const SIZE: Record<AvatarSize, string> = {
  38: "size-9.5 text-14",
  44: "size-11 text-15",
  60: "size-15 text-22",
  64: "size-16 text-24",
  72: "size-18 text-26",
};

type Props = {
  name: string;
  color?: string;
  size?: AvatarSize;
  /** White 5px gap around it, used where two avatars overlap (empty Friends). */
  gap?: boolean;
  /** Set when the avatar is next to the person's name, so screen readers don't read it twice. */
  decorative?: boolean;
};

export function Avatar({ name, color, size = 44, gap, decorative }: Props) {
  return (
    <span
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold text-primary",
        SIZE[size],
        !color && "bg-chip",
        gap && "shadow-avatar-gap",
      )}
      style={color ? { background: tint(color, "avatar") } : undefined}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** The dashed empty avatar with a +, overlapping the one before it (empty Friends). */
export function AddAvatar() {
  return (
    <span
      aria-hidden="true"
      className="-ml-3.5 flex size-18 items-center justify-center rounded-full border-2 border-dashed border-checkbox-ring bg-white text-icon"
    >
      <PlusIcon size={24} />
    </span>
  );
}
