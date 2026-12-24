import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { tint } from "@/lib/utils/color";
import { CheckMark } from "./Checkbox";

/**
 * One task in a list.
 * - "upNext": phone Home (time · dot · title + meta) on a #FAFAFB row
 * - "upNextDesktop": desktop Home (time · dot · title · length)
 * - "tinted": calendar day list, on the category tint (22), "time · category" below
 * - "partner": a partner's schedule (round check · time · dot · title, greyed when done)
 * With `href` the row is a link (e.g. to Task details).
 */
type Props = {
  variant: "upNext" | "upNextDesktop" | "tinted" | "partner";
  title: string;
  color: string;
  /** "2:00 PM" */
  time: string;
  /** upNext: "1 hr · Classes". upNextDesktop: "1 hr". tinted: "Research". */
  meta?: string;
  /** partner: null when the partner shares busy/free only (no check shown) */
  done?: boolean | null;
  href?: string;
};

function Dot({ color, size }: { color: string; size: 8 | 10 }) {
  return (
    <span
      aria-hidden="true"
      className={cn("shrink-0 rounded-full", size === 8 ? "size-2" : "size-2.5")}
      style={{ background: color }}
    />
  );
}

export function TaskRow({ variant, title, color, time, meta, done, href }: Props) {
  let body: ReactNode;
  let box: string;
  let style: React.CSSProperties | undefined;

  if (variant === "upNext") {
    box = "flex items-center gap-3.5 rounded-16 bg-row px-3.5 py-3";
    body = (
      <>
        <span className="w-13.5 shrink-0 text-13 font-medium text-secondary">{time}</span>
        <Dot color={color} size={10} />
        <span className="min-w-0 flex-1">
          <span className="block text-14 font-medium">{title}</span>
          {meta && <span className="block text-12 text-muted">{meta}</span>}
        </span>
      </>
    );
  } else if (variant === "upNextDesktop") {
    box = "flex items-center gap-3.5 rounded-16 bg-row px-4 py-3.5";
    body = (
      <>
        <span className="w-18 shrink-0 text-13 font-medium text-secondary">{time}</span>
        <Dot color={color} size={10} />
        <span className="min-w-0 flex-1 text-14 font-medium">{title}</span>
        {meta && <span className="text-12 text-muted">{meta}</span>}
      </>
    );
  } else if (variant === "tinted") {
    box = "flex items-center gap-3 rounded-14 px-3.5 py-3";
    style = { background: tint(color, "block") };
    body = (
      <>
        <Dot color={color} size={10} />
        <span className="flex-1">
          <span className="block text-14 font-medium">{title}</span>
          <span className="block text-12 text-secondary">
            {time}
            {meta && ` · ${meta}`}
          </span>
        </span>
      </>
    );
  } else {
    box = "flex items-center gap-2.5 text-13";
    body = (
      <>
        {done === null ? (
          // A busy-only partner: whether it is done isn't shared. The space keeps rows lined up.
          <>
            <span aria-hidden="true" className="invisible">
              <CheckMark shape="task" checked={false} />
            </span>
            <span className="sr-only">Busy:</span>
          </>
        ) : (
          <>
            <CheckMark shape="task" checked={!!done} />
            <span className="sr-only">{done ? "Done:" : "To do:"}</span>
          </>
        )}
        <span className="w-16 shrink-0 text-muted">{time}</span>
        <Dot color={color} size={8} />
        <span className={cn("flex-1", done ? "text-icon" : "text-primary")}>{title}</span>
      </>
    );
  }

  if (href) {
    return (
      <Link href={href} className={box} style={style}>
        {body}
      </Link>
    );
  }
  return (
    <div className={box} style={style}>
      {body}
    </div>
  );
}
