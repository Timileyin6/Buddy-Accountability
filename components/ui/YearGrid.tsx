"use client";

import { cn } from "@/lib/utils/cn";
import { monthCells, weekdayLabels, type WeekStart } from "@/lib/utils/calendar-layout";

/**
 * Twelve small months. Tapping one opens that month.
 * - "phone": 3 columns, tiny day numbers, no weekday letters
 * - "desktop": 4 columns of bordered cards with weekday letters
 * The month containing today has a pink name; today is a black circle.
 */
type Props = {
  year: number;
  weekStart?: WeekStart;
  size?: "phone" | "desktop";
  /** Today, if it falls in this year. `month` is 0-based. */
  today?: { month: number; day: number };
  onSelect?: (month: number) => void;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function YearGrid({ year, weekStart = "mon", size = "phone", today, onSelect }: Props) {
  const desktop = size === "desktop";
  return (
    <div className={cn("grid", desktop ? "grid-cols-4 gap-3.5" : "grid-cols-3 gap-x-3.5 gap-y-4.5")}>
      {MONTHS.map((name, m) => {
        const current = today?.month === m;
        return (
          <button
            key={name}
            type="button"
            aria-label={`${name} ${year}`}
            onClick={() => onSelect?.(m)}
            className={cn(
              "flex flex-col text-left",
              desktop ? "gap-1.5 rounded-18 border-[1.5px] border-divider px-4 py-3.5" : "gap-1",
            )}
          >
            <span
              className={cn(
                "font-semibold",
                desktop ? "text-15" : "text-13",
                current ? "text-current-month" : "text-primary",
              )}
            >
              {desktop ? name : name.slice(0, 3)}
            </span>
            <span aria-hidden="true" className="grid grid-cols-7 gap-y-px">
              {desktop &&
                weekdayLabels(weekStart, "letter").map((l, i) => (
                  <span key={`h${i}`} className="text-center text-10 leading-5.5 text-icon">
                    {l}
                  </span>
                ))}
              {monthCells(year, m, weekStart).map((d, i) => {
                const isToday = current && d === today?.day;
                return (
                  <span
                    key={i}
                    className={cn(
                      "rounded-full text-center",
                      desktop ? "h-5.5 text-11 leading-5.5" : "text-year leading-3",
                      isToday ? "bg-primary text-white" : "text-secondary",
                    )}
                  >
                    {d ?? ""}
                  </span>
                );
              })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
