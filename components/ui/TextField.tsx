import { useId, useLayoutEffect, useRef, type ChangeEvent, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";
import { SearchIcon } from "./icons";

/**
 * Text input.
 * - "field": visible label above a 48 or 50px box (Add task, Sign in)
 * - "pill": round chat box with a hidden label (phone 48px, desktop 46px on white)
 * - "search": desktop task search, 44px round with a magnifier
 * The design draws no focus ring; the border turns black on focus so keyboard users can see it.
 * Heights: the design's inputs put the 1.5px border outside the stated height, so a "48px"
 * field is 51px on screen (50 → 53, 46 → 49). The heights below are the on-screen ones.
 */
type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "className"> & {
  label: string;
  variant?: "field" | "pill" | "search";
  /** field: 48 (Add task) or 50 (Sign in). pill: 48 (phone) or 46 (desktop). */
  size?: 46 | 48 | 50;
  className?: string;
};

export function TextField({ label, variant = "field", size, className, id, ...input }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const ref = useRef<HTMLInputElement>(null);
  // Text typed (or filled in by a password manager) before the page's code was running is kept.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && input.value !== undefined && el.value !== input.value) input.onChange?.({ target: el, currentTarget: el } as ChangeEvent<HTMLInputElement>);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once, as the page's code starts
  }, []);

  if (variant === "field") {
    const h = size === 50 ? "h-13.25 px-4" : "h-12.75 px-3.5";
    return (
      <label htmlFor={inputId} className={cn("flex flex-col gap-1.5 text-12 font-medium text-muted", className)}>
        {label}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            h,
            "w-full rounded-14 border-[1.5px] border-border bg-white text-15 font-normal text-primary outline-none placeholder:text-icon focus:border-primary",
          )}
          {...input}
        />
      </label>
    );
  }

  if (variant === "pill") {
    const desktop = size === 46;
    return (
      <div className={cn("flex flex-1", className)}>
        <label htmlFor={inputId} className="sr-only">
          {label}
        </label>
        <input
          id={inputId}
          className={cn(
            "min-w-0 flex-1 border-[1.5px] border-border bg-white text-14 text-primary outline-none placeholder:text-icon focus:border-primary",
            desktop ? "h-12.25 rounded-full px-4" : "h-12.75 rounded-full px-4.5",
          )}
          {...input}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex h-11 w-65 items-center gap-2 rounded-full border-[1.5px] border-border bg-white px-4 focus-within:border-primary",
        className,
      )}
    >
      <SearchIcon size={16} className="shrink-0 text-icon" />
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <input
        id={inputId}
        type="search"
        className="min-w-0 flex-1 border-none bg-transparent text-14 text-primary outline-none placeholder:text-icon"
        {...input}
      />
    </div>
  );
}

/** Several lines of text with a visible label, in the "field" style (Edit sheet "Notes"). */
export function TextArea({
  label,
  className,
  id,
  ...input
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & { label: string; className?: string }) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <label htmlFor={inputId} className={cn("flex flex-col gap-1.5 text-12 font-medium text-muted", className)}>
      {label}
      <textarea
        id={inputId}
        rows={3}
        className="w-full resize-none rounded-14 border-[1.5px] border-border bg-white px-3.5 py-3 text-15 leading-[1.5] font-normal text-primary outline-none placeholder:text-icon focus:border-primary"
        {...input}
      />
    </label>
  );
}
