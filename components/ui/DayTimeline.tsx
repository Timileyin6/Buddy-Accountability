import { cn } from "@/lib/utils/cn";
import { blockPosition, hourLabels, nowLineTop } from "@/lib/utils/calendar-layout";
import { tint } from "@/lib/utils/color";
import { EventBox, NowLine, hourLines, type CalendarEvent } from "./calendar-shared";

/**
 * One day, blocks sized by time.
 * - "phone": 60px per hour (8 am – 8 pm in the design), title over time
 * - "desktop": 56px per hour (8 am – 9 pm), title and "time · category" on one line,
 *   current-time line
 */
type Props = {
  events: CalendarEvent[];
  size?: "phone" | "desktop";
  firstHour?: number;
  lastHour?: number;
  now?: number;
  label: string;
};

export function DayTimeline({ events, size = "phone", firstHour = 8, lastHour, now, label }: Props) {
  const desktop = size === "desktop";
  const last = lastHour ?? (desktop ? 21 : 20);
  const hourHeight = desktop ? 56 : 60;
  const hours = hourLabels(firstHour, last, desktop);
  const height = hours.length * hourHeight;
  const lineTop = now === undefined ? null : nowLineTop(now, { firstHour, lastHour: last, hourHeight });

  return (
    <div className={cn("grid", desktop ? "grid-cols-[64px_minmax(0,1fr)]" : "grid-cols-[52px_minmax(0,1fr)]")}>
      <div aria-hidden="true" className="flex flex-col">
        {hours.map((h) => (
          <span
            key={h}
            className={cn("text-11 leading-none text-icon", desktop ? "h-14 -translate-y-1.75" : "h-15 -translate-y-1.5")}
          >
            {h}
          </span>
        ))}
      </div>
      <div
        role="group"
        aria-label={label}
        className={cn("relative", desktop && "border-l border-divider")}
        style={{ height, ...hourLines("#FFFFFF", desktop ? "var(--color-grid-f3)" : "var(--color-track)", hourHeight) }}
      >
        {events.map((e) => {
          const pos = blockPosition(e.start, e.end, { firstHour, hourHeight, inset: desktop ? 2 : 1 });
          return (
            <EventBox
              key={e.id}
              href={e.href}
              label={`${e.title}, ${e.timeLabel}`}
              className={cn(
                "absolute flex gap-2.5 overflow-hidden rounded-12 px-3 py-2",
                desktop ? "inset-x-2" : "inset-x-0",
              )}
              style={{ top: pos.top, height: pos.height, background: tint(e.color, "block") }}
            >
              <span aria-hidden="true" className="w-1 shrink-0 rounded-[2px]" style={{ background: e.color }} />
              {desktop ? (
                <span className="flex flex-wrap items-baseline gap-2.5">
                  <span className="text-13 font-semibold">{e.title}</span>
                  <span className="text-12 text-secondary">{e.timeLabel}</span>
                </span>
              ) : (
                <span>
                  <span className="block text-13 leading-[1.3] font-semibold">{e.title}</span>
                  <span className="block text-11 text-secondary">{e.timeLabel}</span>
                </span>
              )}
            </EventBox>
          );
        })}
        {lineTop !== null && <NowLine top={lineTop} />}
      </div>
    </div>
  );
}
