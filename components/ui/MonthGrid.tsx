"use client";

import { cn } from "@/lib/utils/cn";
import { distinctColors, monthCells, weekdayLabels, type WeekStart } from "@/lib/utils/calendar-layout";
import { tint } from "@/lib/utils/color";

/**
 * A month of dates.
 * - "phone": 34px circles, up to 3 category dots per day; today black, selected day ringed
 * - "desktop": bordered cells with up to 2 task bars and "+N more"; today's cell #FBFBFC
 * - "mini": the small month in the desktop calendar sidebar; the shown week highlighted
 * `month` is 0-based (December = 11).
 */
type DayTask = { title: string; color: string };

type Props = {
  year: number;
  month: number;
  weekStart?: WeekStart;
  size?: "phone" | "desktop" | "mini";
  /** Day of this month that is today, if any */
  today?: number;
  selected?: number;
  onSelect?: (day: number) => void;
  /** phone: category colours per day (only the first 3 distinct are drawn) */
  dots?: Record<number, string[]>;
  /** desktop: tasks per day */
  tasks?: Record<number, DayTask[]>;
  /** mini: first and last day of the highlighted week */
  range?: [number, number];
  /** phone: 42px cells without the dots row (empty Calendar) */
  compact?: boolean;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function MonthGrid({
  year,
  month,
  weekStart = "mon",
  size = "phone",
  today,
  selected,
  onSelect,
  dots,
  tasks,
  range,
  compact,
}: Props) {
  const cells = monthCells(year, month, weekStart);
  const name = MONTHS[month];

  if (size === "mini") {
    return (
      <div className="grid grid-cols-7 gap-y-0.5" aria-label={`${name} ${year}`} role="group">
        {weekdayLabels(weekStart, "letter").map((l, i) => (
          <span key={`h${i}`} aria-hidden="true" className="flex h-6.5 items-center justify-center text-11 font-medium text-icon">
            {l}
          </span>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />;
          const isToday = d === today;
          const inRange = range && d >= range[0] && d <= range[1];
          return (
            <button
              key={i}
              type="button"
              aria-label={`${name} ${d}`}
              aria-current={isToday ? "date" : undefined}
              onClick={() => onSelect?.(d)}
              className={cn(
                "flex h-6.5 items-center justify-center rounded-full text-11",
                isToday ? "bg-primary text-white" : inRange ? "bg-chip text-primary" : "text-primary",
                isToday || inRange ? "font-semibold" : "font-normal",
              )}
            >
              {d}
            </button>
          );
        })}
      </div>
    );
  }

  if (size === "desktop") {
    // Fill the last row so every cell has its borders.
    const filled = [...cells];
    while (filled.length % 7 !== 0) filled.push(null);
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div aria-hidden="true" className="grid grid-cols-7">
          {weekdayLabels(weekStart, "short").map((l) => (
            <span key={l} className="pb-2 pl-2.5 text-12 text-muted">
              {l}
            </span>
          ))}
        </div>
        <div
          role="group"
          aria-label={`${name} ${year}`}
          className="grid flex-1 auto-rows-[minmax(0,1fr)] grid-cols-7 border-r border-b border-divider"
        >
          {filled.map((d, i) => {
            if (d === null) return <div key={i} className="border-t border-l border-divider bg-row" />;
            const isToday = d === today;
            const list = tasks?.[d] ?? [];
            const more = list.length - 2;
            return (
              <button
                key={i}
                type="button"
                aria-label={`${name} ${d}, ${list.length} ${list.length === 1 ? "task" : "tasks"}${list.length ? `: ${list.slice(0, 2).map((t) => t.title).join(", ")}` : ""}`}
                aria-current={isToday ? "date" : undefined}
                onClick={() => onSelect?.(d)}
                className={cn(
                  "flex min-w-0 flex-col gap-0.75 border-t border-l border-divider p-1.5 text-left",
                  isToday ? "bg-today-column" : "bg-white",
                )}
              >
                <span
                  className={cn(
                    "flex h-6.5 min-w-6.5 items-center justify-center self-start rounded-full text-13",
                    isToday ? "bg-primary font-semibold text-white" : "font-medium text-primary",
                  )}
                >
                  {d}
                </span>
                {list.slice(0, 2).map((t, j) => (
                  <span
                    key={j}
                    className="flex h-5 items-center gap-1.25 overflow-hidden rounded-6 px-1.5 text-11 font-medium whitespace-nowrap"
                    style={{ background: tint(t.color, "block") }}
                  >
                    <span aria-hidden="true" className="h-3 w-0.75 shrink-0 rounded-[2px]" style={{ background: t.color }} />
                    {t.title}
                  </span>
                ))}
                {more > 0 && <span className="pl-1.5 text-11 text-muted">+{more} more</span>}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div aria-hidden="true" className="mb-1.5 grid grid-cols-7">
        {weekdayLabels(weekStart, "letter").map((l, i) => (
          <span key={i} className="text-center text-11 font-medium text-icon">
            {l}
          </span>
        ))}
      </div>
      <div role="group" aria-label={`${name} ${year}`} className="grid grid-cols-7 gap-y-1">
        {cells.map((d, i) => {
          if (d === null) return <span key={i} />;
          const isToday = d === today;
          const isSelected = d === selected;
          const dayDots = distinctColors(dots?.[d] ?? []);
          return (
            <button
              key={i}
              type="button"
              aria-label={`${name} ${d}`}
              aria-pressed={isSelected}
              aria-current={isToday ? "date" : undefined}
              onClick={() => onSelect?.(d)}
              className={cn("flex flex-col items-center", compact ? "h-10.5 justify-center" : "h-12.5 gap-1")}
            >
              <span
                className={cn(
                  "flex size-8.5 items-center justify-center rounded-full text-14",
                  isToday ? "bg-primary text-white" : "text-primary",
                  isToday || isSelected ? "font-semibold" : "font-normal",
                  isSelected && !isToday && "shadow-selected",
                )}
              >
                {d}
              </span>
              {!compact && (
                <span aria-hidden="true" className="flex h-1.25 gap-0.75">
                  {dayDots.map((c) => (
                    <span key={c} className="size-1.25 rounded-full" style={{ background: c }} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
