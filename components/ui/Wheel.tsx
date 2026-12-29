"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils/cn";
import { IconButton } from "./IconButton";
import { KeyboardIcon } from "./icons";

/**
 * Add task's Date and Time pickers (owner's request, 2026-12-29): a field that opens a panel of
 * wheels under it, and a keyboard button in the panel that switches to typing instead.
 * The field is one grid item and the panel another that spans both columns and comes after the
 * fields (`order-1`), so the Date and Time fields stay side by side whichever panel is open.
 */
export function PickerField({
  label,
  value,
  onType,
  open,
  onOpenChange,
  panelLabel,
  typeLabel,
  backLabel,
  backIcon,
  emptyText,
  placeholder,
  children,
}: {
  label: string;
  /** The field's text. */
  value: string;
  onType: (text: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name of the panel, e.g. "Time wheel". */
  panelLabel: string;
  /** The keyboard button's name, e.g. "Type the time". */
  typeLabel: string;
  /** The button in the typing box that goes back to the wheels, e.g. "Use the time wheel". */
  backLabel: string;
  backIcon: ReactNode;
  /** Shown greyed in the field when the value is empty (an optional field), e.g. "No end date". */
  emptyText?: string;
  /** Placeholder of the typing box. */
  placeholder?: string;
  /** The panel's wheels; gets the keyboard button to place. */
  children: (typeButton: ReactNode) => ReactNode;
}) {
  const [typing, setTyping] = useState(false);
  const labelId = useId();
  const valueId = useId();
  const inputId = useId();
  const panelId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (typing) inputRef.current?.focus();
  }, [typing]);

  const typeButton = (
    <IconButton
      label={typeLabel}
      size={36}
      tone="white"
      className="bg-transparent"
      onClick={() => {
        setTyping(true);
        onOpenChange(false);
      }}
    >
      <KeyboardIcon size={20} className="text-secondary" />
    </IconButton>
  );

  return (
    <>
      <div className="flex min-w-0 flex-col gap-1.5 text-12 font-medium text-muted">
        {typing ? (
          <>
            <label htmlFor={inputId}>{label}</label>
            <div className="flex h-12.75 items-center rounded-14 border-[1.5px] border-border bg-white pr-1.5 pl-3.5 focus-within:border-primary">
              <input
                ref={inputRef}
                id={inputId}
                value={value}
                onChange={(e) => onType(e.target.value)}
                placeholder={placeholder}
                className="min-w-0 flex-1 bg-transparent text-15 font-normal text-primary outline-none placeholder:text-icon"
              />
              <IconButton
                label={backLabel}
                size={36}
                tone="white"
                onClick={() => {
                  setTyping(false);
                  onOpenChange(true);
                }}
              >
                {backIcon}
              </IconButton>
            </div>
          </>
        ) : (
          <>
            <span id={labelId}>{label}</span>
            <button
              type="button"
              aria-labelledby={`${labelId} ${valueId}`}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => onOpenChange(!open)}
              className={cn(
                "flex h-12.75 w-full items-center rounded-14 border-[1.5px] bg-white px-3.5 text-left text-15 font-normal text-primary outline-none focus-visible:border-primary",
                open ? "border-primary" : "border-border",
              )}
            >
              <span
                id={valueId}
                className={cn("truncate", !value && "text-icon")}
              >
                {value || emptyText}
              </span>
            </button>
          </>
        )}
      </div>

      {open && !typing && (
        <div
          id={panelId}
          role="group"
          aria-label={panelLabel}
          className="order-1 col-span-full flex flex-col gap-2.5 rounded-18 bg-surface p-3"
        >
          {children(typeButton)}
        </div>
      )}
    </>
  );
}

/** Height of one number on a wheel. The wheel is 100px tall, so the numbers above and below are cut off. */
const ITEM = 40;

/**
 * One wheel of numbers or names. Scrolls with a finger, mouse wheel or the arrow keys, and
 * tapping a grey item above or below picks it. A looping wheel draws its list several times and
 * quietly re-centres after each scroll, so 59 is followed by 00 again; a wheel that doesn't loop
 * (years) stops at its ends.
 */
export function Wheel({
  label,
  count,
  value,
  text,
  onChange,
  loop = true,
  className,
}: {
  label: string;
  count: number;
  /** 0 to count − 1. */
  value: number;
  text: (i: number) => string;
  onChange: (value: number) => void;
  loop?: boolean;
  /** Width, e.g. "flex-[1.3]" for a wider year wheel. */
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const repeat = loop ? (count <= 12 ? 7 : 3) : 1;
  const middle = Math.floor(repeat / 2) * count;
  /** Index of the item in the centre, live while scrolling. */
  const [centre, setCentre] = useState(middle + value);
  /**
   * The latest value and onChange, for `settle`: it runs after a timer, and the scroll that set
   * the timer may come from a render that is already out of date (another wheel changed since).
   */
  const latest = useRef({ value, onChange });
  useLayoutEffect(() => {
    latest.current = { value, onChange };
  });

  // Show the value (in the middle copy) when it changes from outside: keys, AM/PM, another tab.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const at = Math.round(el.scrollTop / ITEM);
    if (el.scrollTop > 0 && at % count === value && at < count * repeat) return;
    el.scrollTop = (middle + value) * ITEM;
    setCentre(middle + value);
  }, [value, count, middle, repeat]);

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
    const v =
      Math.min(Math.round(el.scrollTop / ITEM), count * repeat - 1) % count;
    const top = (middle + v) * ITEM;
    if (loop && Math.abs(el.scrollTop - top) > 2) el.scrollTop = top;
    if (v !== latest.current.value) latest.current.onChange(v);
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowUp: 1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = value + step;
    onChange(
      loop
        ? ((next % count) + count) % count
        : Math.min(Math.max(next, 0), count - 1),
    );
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
      className={cn(
        "h-25 min-w-0 flex-1 snap-y snap-mandatory overflow-y-auto rounded-16 bg-white py-7.5 outline-none [scrollbar-width:none] focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-primary [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {Array.from({ length: count * repeat }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          onClick={() =>
            ref.current?.scrollTo({ top: i * ITEM, behavior: "smooth" })
          }
          className={cn(
            "flex h-10 snap-center items-center justify-center text-30 leading-none font-medium tabular-nums select-none",
            i === centre ? "text-primary" : "text-icon",
          )}
        >
          {text(i % count)}
        </div>
      ))}
    </div>
  );
}
