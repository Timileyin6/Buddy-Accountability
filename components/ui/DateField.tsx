"use client";

import { getDaysInMonth } from "date-fns";
import { useState } from "react";
import { dateFieldLabel, parseDateField } from "@/lib/data/format";
import { CalendarIcon } from "./icons";
import { PickerField, Wheel } from "./Wheel";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
/** The year wheel: last year to five years ahead (and the shown date's year, if outside that). */
const YEARS_BACK = 1;
const YEARS_AHEAD = 5;

/**
 * Add task "Date": a field showing "Mon, 14 Dec" that opens day, month and year wheels, styled
 * like the time wheel (owner's request, 2026-12-29). The keyboard button switches to typing.
 * `today` decides the year of a typed date without one, and the first year on the wheel.
 */
export function DateField({
  label,
  value,
  onChange,
  today,
  open,
  onOpenChange,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  today: Date;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  /** The wheels' date; kept when the typed text can't be read. */
  const [date, setDate] = useState(() => parseDateField(value, today) ?? today);

  function setWheel(year: number, month: number, day: number) {
    const d = new Date(
      year,
      month,
      Math.min(day, getDaysInMonth(new Date(year, month))),
    );
    setDate(d);
    onChange(dateFieldLabel(d, today));
  }

  function type(text: string) {
    onChange(text);
    const d = parseDateField(text, today);
    if (d) setDate(d);
  }

  const first = Math.min(today.getFullYear() - YEARS_BACK, date.getFullYear());
  const last = Math.max(today.getFullYear() + YEARS_AHEAD, date.getFullYear());
  const [y, m, d] = [date.getFullYear(), date.getMonth(), date.getDate()];

  return (
    <PickerField
      label={label}
      value={value}
      onType={type}
      open={open}
      onOpenChange={onOpenChange}
      panelLabel="Date wheel"
      typeLabel="Type the date"
      backLabel="Use the date wheel"
      backIcon={<CalendarIcon size={18} className="text-icon" />}
    >
      {(typeButton) => (
        <div className="flex items-center gap-2">
          <Wheel
            label="Day"
            className="flex-[0.8]"
            count={getDaysInMonth(date)}
            value={d - 1}
            text={(i) => String(i + 1)}
            onChange={(i) => setWheel(y, m, i + 1)}
          />
          <Wheel
            label="Month"
            count={12}
            value={m}
            text={(i) => MONTHS[i]}
            onChange={(i) => setWheel(y, i, d)}
          />
          <Wheel
            label="Year"
            className="flex-[1.3]"
            count={last - first + 1}
            loop={false}
            value={y - first}
            text={(i) => String(first + i)}
            onChange={(i) => setWheel(first + i, m, d)}
          />
          <div className="shrink-0">{typeButton}</div>
        </div>
      )}
    </PickerField>
  );
}
