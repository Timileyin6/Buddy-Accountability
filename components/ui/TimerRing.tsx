/**
 * Focus timer ring: 260px, 14px stroke. The coloured arc shows the time remaining and
 * shrinks as time passes; the clock and a status line sit inside.
 */
type Props = {
  /** 0 to 1: time left / total */
  remaining: number;
  color: string;
  /** "18:24" */
  clock: string;
  /** "Focusing" or "Paused · tap play" */
  status: string;
};

const RADIUS = 118;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS; // ≈ 741.4, as in the design

export function TimerRing({ remaining, color, clock, status }: Props) {
  const left = Math.min(1, Math.max(0, remaining));
  return (
    <div className="relative size-65">
      <svg aria-hidden="true" width="260" height="260" viewBox="0 0 260 260" className="-rotate-90">
        <circle cx="130" cy="130" r={RADIUS} fill="none" stroke="var(--color-track)" strokeWidth="14" />
        <circle
          cx="130"
          cy="130"
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - left)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span role="timer" className="text-54 font-semibold tracking-[-1px] tabular-nums">
          {clock}
        </span>
        <span className="text-13 text-muted">{status}</span>
      </div>
    </div>
  );
}
