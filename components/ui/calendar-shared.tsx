import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

/** A task as the calendar grids need it. Times are decimal hours in the user's timezone. */
export type CalendarEvent = {
  id: string;
  title: string;
  color: string;
  start: number;
  end: number;
  /** Shown under the title, e.g. "12:30 pm – 1:30 pm" */
  timeLabel: string;
  /** Link to Task details */
  href?: string;
  /** Overlapping blocks sit side by side: this block's lane (0 = left) of `lanes` */
  lane?: number;
  lanes?: number;
};

/**
 * Left and width of a block in its column: the whole column, or its share when it overlaps
 * others. `inset` px are kept free on each side (at least 1px between blocks side by side).
 */
export function laneStyle(e: Pick<CalendarEvent, "lane" | "lanes">, inset: number): CSSProperties {
  const lanes = e.lanes ?? 1;
  const lane = e.lane ?? 0;
  const side = lanes > 1 ? Math.max(inset, 1) : inset;
  return {
    left: `calc(${(lane / lanes) * 100}% + ${side}px)`,
    width: `calc(${100 / lanes}% - ${side * 2}px)`,
  };
}

/** A block that is a link when it has an href, otherwise a plain box. */
export function EventBox({
  href,
  className,
  style,
  label,
  children,
}: {
  href?: string;
  className: string;
  style: CSSProperties;
  label: string;
  children: ReactNode;
}) {
  if (href) {
    return (
      <Link href={href} aria-label={label} className={className} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

/** Red current-time line with a dot at its left end. */
export function NowLine({ top }: { top: number }) {
  return (
    <div aria-hidden="true" className="absolute right-0 -left-1 z-10 h-0.5 bg-now-line" style={{ top }}>
      <span className="absolute -top-1 left-0 size-2.5 rounded-full bg-now-line" />
    </div>
  );
}

/** Horizontal hour lines drawn as a background, as in the designs. */
export function hourLines(base: string, line: string, hourHeight: number): CSSProperties {
  return {
    background: `repeating-linear-gradient(${base} 0 ${hourHeight - 1}px, ${line} ${hourHeight - 1}px ${hourHeight}px)`,
  };
}
