import { cn } from "@/lib/utils/cn";

/**
 * A number with a label on a grey card.
 * - "phone": 22px number, 11px label (Profile)
 * - "desktop": 30px number, 13px label, optional trend line:
 *   "up" green, "down" red, "neutral" grey (e.g. "Best: 12 days")
 */
type Props = {
  value: string;
  label: string;
  size?: "phone" | "desktop";
  trend?: string;
  trendTone?: "up" | "down" | "neutral";
};

const TREND = { up: "text-positive", down: "text-danger", neutral: "text-secondary" } as const;

export function StatTile({ value, label, size = "phone", trend, trendTone = "neutral" }: Props) {
  if (size === "phone") {
    return (
      <div className="rounded-16 bg-surface px-3 py-3.5">
        <div className="text-22 font-semibold">{value}</div>
        <div className="text-11 leading-[1.4] text-muted">{label}</div>
      </div>
    );
  }
  return (
    <div className="rounded-18 bg-surface px-5 py-4.5">
      <div className="text-30 font-semibold">{value}</div>
      <div className="text-13 text-muted">{label}</div>
      {trend && <div className={cn("mt-1.5 text-12", TREND[trendTone])}>{trend}</div>}
    </div>
  );
}
