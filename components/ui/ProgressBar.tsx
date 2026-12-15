import { cn } from "@/lib/utils/cn";

/**
 * Progress bar.
 * Heights from the designs: 5 (partner rows), 6 (phone Now card), 8 (desktop Now card),
 * 10 (desktop time-by-category). Track: "white" on tinted cards, "track" (#F0F0F3) on white,
 * "chip" (#F2F2F4) on desktop Profile, "ec" (#ECECEF) in the desktop Friends list.
 */
type Props = {
  /** 0 to 1 */
  value: number;
  color: string;
  height?: 5 | 6 | 8 | 10;
  track?: "white" | "track" | "chip" | "ec";
  label: string;
  /** The desktop Now card and partner bars have a square-ended fill. */
  roundFill?: boolean;
  className?: string;
};

const HEIGHT = { 5: "h-1.25", 6: "h-1.5", 8: "h-2", 10: "h-2.5" } as const;
const TRACK = { white: "bg-white", track: "bg-track", chip: "bg-chip", ec: "bg-grid-ec" } as const;

export function ProgressBar({ value, color, height = 5, track = "track", label, roundFill = true, className }: Props) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn("w-full overflow-hidden rounded-full", HEIGHT[height], TRACK[track], className)}
    >
      <div className={cn("h-full", roundFill && "rounded-full")} style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
