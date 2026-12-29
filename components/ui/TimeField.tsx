"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { minuteLabel, minuteRange, minuteRangeLabel, type MinuteRange } from "@/lib/data/format";
import { cn } from "@/lib/utils/cn";
import { IconButton } from "./IconButton";
import { ClockIcon, KeyboardIcon } from "./icons";
import { SegmentedControl } from "./SegmentedControl";

const DAY_END = 24 * 60 - 1;
/** Shown when the field's text can't be read: 9:00 – 10:00 AM. */
const FALLBACK: MinuteRange = { start: 9 * 60, end: 10 * 60 };

type Props = {
  label: string;
  /** The field's text, e.g. "3:00 – 4:00 PM". */
  value: string;
  onChange: (text: string) => void;
};

/**
 * Add task "Time": a field showing "3:00 – 4:00 PM". Tapping it opens a time wheel under it
 * (owner's request, 2026-12-29): Starts / Ends tabs, hour and minute wheels, AM / PM and a
 * keyboard button that switches to typing the time. Moving the start keeps the task's length.
 * Returns two grid items: the field (one column) and the wheel panel (both columns).
 */
export function TimeField({ label, value, onChange }: Props) {
  const [mode, setMode] = useState<"closed" | "wheel" | "typing">("closed");
  const [edge, setEdge] = useState<"start" | "end">("start");
  /** The wheels' own copy, so an end before the start can be shown while it is being changed. */
  const [range, setRange] = useState<MinuteRange>(() => minuteRange(value) ?? FALLBACK);
  const labelId = useId();
  const valueId = useId();
  const inputId = useId();
  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode === "typing") inputRef.current?.focus();
  }, [mode]);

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
    setWheel({ start: m, end: Math.min(m + Math.max(range.end - range.start, 0), DAY_END) });
  }
  const hour = Math.floor(minutes / 60);
  const pm = hour >= 12;

  return (
    <>
      <div className="flex flex-col gap-1.5 text-12 font-medium text-muted">
        {mode === "typing" ? (
          <>
            <label htmlFor={inputId}>{label}</label>
            <div className="flex h-12.75 items-center rounded-14 border-[1.5px] border-border bg-white pr-1.5 pl-3.5 focus-within:border-primary">
              <input
                ref={inputRef}
                id={inputId}
                value={value}
                onChange={(e) => type(e.target.value)}
                className="min-w-0 flex-1 bg-transparent text-15 font-normal text-primary outline-none"
              />
              <IconButton label="Use the time wheel" size={36} tone="white" onClick={() => setMode("wheel")}>
                <ClockIcon size={18} className="text-icon" />
              </IconButton>
            </div>
          </>
        ) : (
          <>
            <span id={labelId}>{label}</span>
            <button
              type="button"
              aria-labelledby={`${labelId} ${valueId}`}
              aria-expanded={mode === "wheel"}
              aria-controls={panelId}
              onClick={() => setMode(mode === "wheel" ? "closed" : "wheel")}
              className={cn(
                "flex h-12.75 w-full items-center rounded-14 border-[1.5px] bg-white px-3.5 text-left text-15 font-normal text-primary outline-none focus-visible:border-primary",
                mode === "wheel" ? "border-primary" : "border-border",
              )}
            >
              <span id={valueId} className="truncate">
                {value}
              </span>
            </button>
          </>
        )}
      </div>

      {mode === "wheel" && (
        <div id={panelId} role="group" aria-label="Time wheel" className="col-span-2 flex flex-col gap-3 rounded-20 bg-surface p-3.5">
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
              repeat={7}
              value={hour % 12}
              text={(i) => String(i === 0 ? 12 : i).padStart(2, "0")}
              onChange={(h) => setMinutes((h + (pm ? 12 : 0)) * 60 + (minutes % 60))}
            />
            <span aria-hidden="true" className="text-40 leading-none font-medium text-primary">
              :
            </span>
            <Wheel
              label={edge === "start" ? "Start minute" : "End minute"}
              count={60}
              repeat={3}
              value={minutes % 60}
              text={(i) => String(i).padStart(2, "0")}
              onChange={(m) => setMinutes(hour * 60 + m)}
            />
            <div className="flex shrink-0 flex-col items-center gap-2.5 pl-1">
              {(["AM", "PM"] as const).map((mer) => {
                const selected = (mer === "PM") === pm;
                return (
                  <button
                    key={mer}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => !selected && setMinutes((minutes + 12 * 60) % (24 * 60))}
                    className={cn(
                      "size-11 rounded-full text-14 font-semibold",
                      selected ? "bg-primary text-white" : "bg-white text-secondary",
                    )}
                  >
                    {mer}
                  </button>
                );
              })}
              <IconButton label="Type the time" size={36} tone="white" className="bg-transparent" onClick={() => setMode("typing")}>
                <KeyboardIcon size={20} className="text-secondary" />
              </IconButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** Height of one number on a wheel. The wheel is 120px tall, so the numbers above and below are cut off. */
const ITEM = 48;

/**
 * One looping wheel of numbers (hours or minutes). Scrolls with a finger, mouse wheel or the
 * arrow keys, and tapping a grey number above or below picks it. The list is drawn `repeat`
 * times and quietly re-centred after each scroll, so 59 is followed by 00 again.
 */
function Wheel({
  label,
  count,
  repeat,
  value,
  text,
  onChange,
}: {
  label: string;
  count: number;
  repeat: number;
  value: number;
  text: (i: number) => string;
  onChange: (value: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const middle = Math.floor(repeat / 2) * count;
  /** Index of the number in the centre, live while scrolling. */
  const [centre, setCentre] = useState(middle + value);

  // Show the value in the middle copy when it changes from outside (keys, AM/PM, the other tab).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const at = Math.round(el.scrollTop / ITEM);
    if (el.scrollTop > 0 && at % count === value) return;
    el.scrollTop = (middle + value) * ITEM;
    setCentre(middle + value);
  }, [value, count, middle]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function onScroll() {
    const el = ref.current;
    if (!el) return;
    setCentre(Math.round(el.scrollTop / ITEM));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, 120);
  }

  function settle() {
    const el = ref.current;
    if (!el) return;
    const v = Math.round(el.scrollTop / ITEM) % count;
    const top = (middle + v) * ITEM;
    if (Math.abs(el.scrollTop - top) > 2) el.scrollTop = top;
    if (v !== value) onChange(v);
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    onChange((((value + step) % count) + count) % count);
  }

  return (
    <div
      ref={ref}
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={count - 1}
      aria-valuetext={text(value)}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      className="h-30 min-w-0 flex-1 snap-y snap-mandatory overflow-y-auto rounded-18 bg-white py-9 outline-none [scrollbar-width:none] focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-primary [&::-webkit-scrollbar]:hidden"
    >
      {Array.from({ length: count * repeat }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          onClick={() => ref.current?.scrollTo({ top: i * ITEM, behavior: "smooth" })}
          className={cn(
            "flex h-12 snap-center items-center justify-center text-40 leading-none font-medium tabular-nums select-none",
            i === centre ? "text-primary" : "text-icon",
          )}
        >
          {text(i % count)}
        </div>
      ))}
    </div>
  );
}
