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
};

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
