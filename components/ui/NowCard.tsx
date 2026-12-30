import Link from "next/link";
import { tint } from "@/lib/utils/color";
import { Button } from "./Button";
import { ProgressBar } from "./ProgressBar";

/**
 * "Happening now" card on the category tint (1A).
 * - phone: title links to Task details, progress + "35 min left", Mark as done / +15 min
 * - desktop: wider, "2 of 4 steps done" in the time line, Start focus / Mark as done
 */
type Props = {
  size?: "phone" | "desktop";
  title: string;
  color: string;
  category: string;
  /** "12:30 – 1:30 PM" */
  timeRange: string;
  /** 0 to 1: elapsed / duration */
  progress: number;
  /** phone: "35 min left" */
  timeLeft?: string;
  /** desktop: "2 of 4 steps done" */
  steps?: string;
  detailHref?: string;
  focusHref?: string;
  onDone?: () => void;
  onAddTime?: () => void;
};

function Label({ color }: { color: string }) {
  return (
    <span className="flex items-center gap-2 text-12 font-semibold tracking-[0.4px] text-accent uppercase">
      <span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />
      Happening now
    </span>
  );
}

export function NowCard({
  size = "phone",
  title,
  color,
  category,
  timeRange,
  progress,
  timeLeft,
  steps,
  detailHref,
  focusHref,
  onDone,
  onAddTime,
}: Props) {
  if (size === "phone") {
    return (
      <section
        aria-label="Happening now"
        className="flex flex-col gap-3.5 rounded-22 p-5"
        style={{ background: tint(color, "card") }}
      >
        <Label color={color} />
        <div>
          {detailHref ? (
            <Link href={detailHref} className="tap block">
              <h2 className="text-20 leading-[1.3] font-semibold">{title}</h2>
            </Link>
          ) : (
            <h2 className="text-20 leading-[1.3] font-semibold">{title}</h2>
          )}
          <p className="mt-1 text-13 text-secondary">
            {timeRange} · {category}
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <ProgressBar value={progress} color={color} height={6} track="white" label={`${title} progress`} />
          {timeLeft && <span className="text-12 text-secondary">{timeLeft}</span>}
        </div>
        <div className="flex gap-2.5">
          <Button size={44} onClick={onDone} className="flex-1">
            Mark as done
          </Button>
          <Button size={44} variant="white" onClick={onAddTime}>
            +15 min
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Happening now"
      className="flex flex-wrap items-center gap-6 rounded-24 px-7 py-6.5"
      style={{ background: tint(color, "card") }}
    >
      <div className="flex flex-[1_1_320px] flex-col gap-3">
        <Label color={color} />
        {detailHref ? (
          <Link href={detailHref} className="tap">
            <h2 className="text-26 font-semibold">{title}</h2>
          </Link>
        ) : (
          <h2 className="text-26 font-semibold">{title}</h2>
        )}
        <p className="text-14 text-secondary">
          {timeRange} · {category}
          {steps && ` · ${steps}`}
        </p>
        <ProgressBar
          value={progress}
          color={color}
          height={8}
          track="white"
          roundFill={false}
          label={`${title} progress`}
          className="max-w-105"
        />
      </div>
      <div className="flex flex-wrap gap-2.5">
        {focusHref && (
          <Button href={focusHref} size={48} variant="white">
            Start focus
          </Button>
        )}
        <Button size={48} padding="px-5.5" onClick={onDone}>
          Mark as done
        </Button>
      </div>
    </section>
  );
}
