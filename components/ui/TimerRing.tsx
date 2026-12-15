import { cn } from "@/lib/utils/cn";

/**
 * Focus timer ring: 260px, 14px stroke (desktop: 340px, 16px stroke, bigger clock).
 * The coloured arc shows the time remaining and shrinks as time passes; the clock and
 * a status line sit inside.
 */
type Props = {
  /** 0 to 1: time left / total */
  remaining: number;
  color: string;
  /** "18:24" */
  clock: string;
  /** "Focusing" or "Paused · tap play" */
  status: string;
  size?: "phone" | "desktop";
};

// Radius and stroke as in the designs (circumference ≈ 741.4 and 942.5).
const RING = { phone: { box: 260, r: 118, stroke: 14 }, desktop: { box: 340, r: 150, stroke: 16 } } as const;

export function TimerRing({ remaining, color, clock, status, size = "phone" }: Props) {
  const left = Math.min(1, Math.max(0, remaining));
  const { box, r, stroke } = RING[size];
  const c = 2 * Math.PI * r;
  const desktop = size === "desktop";
  return (
    <div className={cn("relative", desktop ? "size-85" : "size-65")}>
      <svg aria-hidden="true" width={box} height={box} viewBox={`0 0 ${box} ${box}`} className="-rotate-90">
        <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke="var(--color-track)" strokeWidth={stroke} />
        <circle
          cx={box / 2}
          cy={box / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span role="timer" className={cn("font-semibold tracking-[-1px] tabular-nums", desktop ? "text-68" : "text-54")}>
          {clock}
        </span>
        <span className={cn("text-muted", desktop ? "text-14" : "text-13")}>{status}</span>
      </div>
    </div>
  );
}
