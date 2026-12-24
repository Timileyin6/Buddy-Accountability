"use client";

import { cn } from "@/lib/utils/cn";
import { blockPosition, hourLabels, nowLineTop } from "@/lib/utils/calendar-layout";
import { tint } from "@/lib/utils/color";
import { EventBox, NowLine, hourLines, laneStyle, type CalendarEvent } from "./calendar-shared";

/**
 * Seven days side by side, blocks sized by time.
 * - "phone": 40px per hour, 9px block text with a coloured bar on top, today column #FAFAFB
 * - "desktop": 48px per hour, hour lines, today column #FBFBFC, current-time line
 * `now` (decimal hours) draws the red line in today's column.
 */
export type WeekDay = {
  /** "M" on the phone, "Mon" on desktop */
  dow: string;
  date: number;
  /** "Monday 14 December", for screen readers */
  fullLabel: string;
  isToday?: boolean;
  events: CalendarEvent[];
};

type Props = {
  days: WeekDay[];
  size?: "phone" | "desktop";
  firstHour?: number;
  lastHour?: number;
  now?: number;
  onSelectDay?: (index: number) => void;
};

export function WeekGrid({ days, size = "phone", firstHour = 8, lastHour = 20, now, onSelectDay }: Props) {
  const desktop = size === "desktop";
  const hourHeight = desktop ? 48 : 40;
  const hours = hourLabels(firstHour, lastHour, desktop);
  const height = hours.length * hourHeight;
  const lineTop = now === undefined ? null : nowLineTop(now, { firstHour, lastHour, hourHeight });

  const header = (
    <div
      className={cn(
        "grid",
        desktop ? "grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-divider pb-2.5" : "mb-2 grid-cols-[34px_repeat(7,minmax(0,1fr))]",
      )}
    >
      <span />
      {days.map((d, i) => {
        const inner = desktop ? (
          <>
            <span className="text-12 text-muted">{d.dow}</span>
            <span
              className={cn(
                "flex h-7.5 min-w-7.5 items-center justify-center rounded-full text-14 font-semibold",
                d.isToday ? "bg-primary text-white" : "text-primary",
              )}
            >
              {d.date}
            </span>
          </>
        ) : (
          <>
            <span className="text-10 text-icon">{d.dow}</span>
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full text-13 font-semibold",
                d.isToday ? "bg-primary text-white" : "text-primary",
              )}
            >
              {d.date}
            </span>
          </>
        );
        const cls = desktop ? "flex items-center gap-2 pl-2.5" : "flex flex-col items-center gap-0.5";
        return onSelectDay ? (
          <button
            key={i}
            type="button"
            aria-label={d.fullLabel}
            aria-current={d.isToday ? "date" : undefined}
            onClick={() => onSelectDay(i)}
            className={cls}
          >
            {inner}
          </button>
        ) : (
          <div key={i} aria-hidden="true" className={cls}>
            {inner}
          </div>
        );
      })}
    </div>
  );

  const body = (
    <div className={cn("grid", desktop ? "grid-cols-[64px_repeat(7,minmax(0,1fr))]" : "relative grid-cols-[34px_repeat(7,minmax(0,1fr))]")}>
      <div aria-hidden="true" className="flex flex-col">
        {hours.map((h) => (
          <span
            key={h}
            className={cn(
              "leading-none text-icon",
              desktop ? "h-12 -translate-y-1.75 text-11" : "h-10 -translate-y-1.25 text-10",
            )}
          >
            {h}
          </span>
        ))}
      </div>
      {days.map((d, i) => (
        <div
          key={i}
          role="group"
          aria-label={d.fullLabel}
          className={cn("relative border-l", desktop ? "border-divider" : "border-track")}
          style={{
            height,
            ...(desktop
              ? hourLines(d.isToday ? "var(--color-today-column)" : "#FFFFFF", "var(--color-grid-f3)", hourHeight)
              : { background: d.isToday ? "var(--color-row)" : "#FFFFFF" }),
          }}
        >
          {d.events.map((e) => {
            const pos = blockPosition(e.start, e.end, { firstHour, hourHeight, inset: desktop ? 2 : 1 });
            const label = `${e.title}, ${e.timeLabel}`;
            return desktop ? (
              <EventBox
                key={e.id}
                href={e.href}
                label={label}
                className="absolute flex gap-1.5 overflow-hidden rounded-10 px-2 py-1.5"
                style={{ top: pos.top, height: pos.height, ...laneStyle(e, 4), background: tint(e.color, "block") }}
              >
                <span aria-hidden="true" className="w-0.75 shrink-0 rounded-[2px]" style={{ background: e.color }} />
                <span className="flex flex-col">
                  <span className="text-12 leading-[1.3] font-semibold">{e.title}</span>
                  <span className="text-10 text-secondary">{e.timeLabel}</span>
                </span>
              </EventBox>
            ) : (
              <EventBox
                key={e.id}
                href={e.href}
                label={label}
                className="absolute overflow-hidden rounded-6 px-1 py-0.75 text-9 leading-[1.2] font-medium"
                style={{ top: pos.top, height: pos.height, ...laneStyle(e, 2), background: tint(e.color, "block") }}
              >
                <span aria-hidden="true" className="mb-0.5 block h-0.75 w-full rounded-[2px]" style={{ background: e.color }} />
                {e.title}
              </EventBox>
            );
          })}
          {d.isToday && lineTop !== null && <NowLine top={lineTop} />}
        </div>
      ))}
    </div>
  );

  if (!desktop) {
    return (
      <div className="flex flex-col">
        {header}
        {body}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <div className="min-w-190">
        {header}
        {body}
      </div>
    </div>
  );
}
