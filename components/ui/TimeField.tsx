"use client";

import { useState } from "react";
import {
  minuteLabel,
  minuteRange,
  minuteRangeLabel,
  type MinuteRange,
} from "@/lib/data/format";
import { cn } from "@/lib/utils/cn";
import { ClockIcon } from "./icons";
import { SegmentedControl } from "./SegmentedControl";
import { PickerField, Wheel } from "./Wheel";

const DAY_END = 24 * 60 - 1;
/** Shown when the field's text can't be read: 9:00 – 10:00 AM. */
const FALLBACK: MinuteRange = { start: 9 * 60, end: 10 * 60 };

/**
 * Add task "Time": a field showing "3:00 – 4:00 PM" that opens a time wheel (owner's request,
 * 2026-12-29): Starts / Ends tabs, hour and minute wheels, AM / PM, and a keyboard button to type
 * the time instead. Moving the start keeps the task's length, unless `keepLength` is false (Settings →
 * Working hours, where the end stays where it is).
 */
export function TimeField({
  label,
  value,
  onChange,
  open,
  onOpenChange,
  keepLength = true,
}: {
  label: string;
  /** The field's text, e.g. "3:00 – 4:00 PM". */
  value: string;
  onChange: (text: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  keepLength?: boolean;
}) {
  const [edge, setEdge] = useState<"start" | "end">("start");
  /** The wheels' own copy, so an end before the start can be shown while it is being changed. */
  const [range, setRange] = useState<MinuteRange>(
    () => minuteRange(value) ?? FALLBACK,
  );

  function setWheel(next: MinuteRange) {
    setRange(next);
    onChange(minuteRangeLabel(next));
  }

  function type(text: string) {
    onChange(text);
    const r = minuteRange(text);
    if (r) setRange(r);
  }

  const minutes = edge === "start" ? range.start : range.end;
  function setMinutes(m: number) {
    if (edge === "end") return setWheel({ start: range.start, end: m });
    if (!keepLength) return setWheel({ start: m, end: range.end });
    setWheel({
      start: m,
      end: Math.min(m + Math.max(range.end - range.start, 0), DAY_END),
    });
  }
  const hour = Math.floor(minutes / 60);
  const pm = hour >= 12;

  return (
    <PickerField
      label={label}
      value={value}
      onType={type}
      open={open}
      onOpenChange={onOpenChange}
      panelLabel="Time wheel"
      typeLabel="Type the time"
      backLabel="Use the time wheel"
      backIcon={<ClockIcon size={18} className="text-icon" />}
    >
      {(typeButton) => (
        <>
          <SegmentedControl
            label="Set the"
            size="dark"
            options={[
              { value: "start", label: `Starts ${minuteLabel(range.start)}` },
              { value: "end", label: `Ends ${minuteLabel(range.end)}` },
            ]}
            value={edge}
            onChange={setEdge}
          />
          <div className="flex items-center gap-2">
            <Wheel
              label={edge === "start" ? "Start hour" : "End hour"}
              count={12}
              value={hour % 12}
              text={(i) => String(i === 0 ? 12 : i).padStart(2, "0")}
              onChange={(h) =>
                setMinutes((h + (pm ? 12 : 0)) * 60 + (minutes % 60))
              }
            />
            <span
              aria-hidden="true"
              className="text-30 leading-none font-medium text-primary"
            >
              :
            </span>
            <Wheel
              label={edge === "start" ? "Start minute" : "End minute"}
              count={60}
              value={minutes % 60}
              text={(i) => String(i).padStart(2, "0")}
              onChange={(m) => setMinutes(hour * 60 + m)}
            />
            <div className="flex shrink-0 flex-col items-center gap-1.5 pl-1">
              <div className="flex gap-1.5">
                {(["AM", "PM"] as const).map((mer) => {
                  const selected = (mer === "PM") === pm;
                  return (
                    <button
                      key={mer}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        !selected && setMinutes((minutes + 12 * 60) % (24 * 60))
                      }
                      className={cn(
                        "size-10 rounded-full text-13 font-semibold",
                        selected
                          ? "bg-primary text-white"
                          : "bg-white text-secondary",
                      )}
                    >
                      {mer}
                    </button>
                  );
                })}
              </div>
              {typeButton}
            </div>
          </div>
        </>
      )}
    </PickerField>
  );
}
