import { useId } from "react";
import { cn } from "@/lib/utils/cn";
import { CheckMark } from "./Checkbox";

/**
 * Pick one from a short list (Settings: week start, task length, what friends see). Real radio
 * buttons, so the arrow keys work; drawn as a grey settings card with the round black check.
 */
export function ChoiceList<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col rounded-18 bg-surface px-4">
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "flex min-h-13.75 cursor-pointer items-center justify-between gap-3 border-b border-grid-e9 text-14 last:border-b-0",
            "has-focus-visible:outline-[1.5px] has-focus-visible:outline-primary",
          )}
        >
          {o.label}
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={o.value === value}
            onChange={() => onChange(o.value)}
          />
          <CheckMark shape="task" checked={o.value === value} />
        </label>
      ))}
    </div>
  );
}
