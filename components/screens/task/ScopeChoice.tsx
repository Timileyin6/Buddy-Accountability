"use client";

import { Button } from "@/components/ui";
import type { EditScope } from "@/lib/data/types";

/**
 * "This one / This and future / All" for editing or deleting a repeating task
 * (DESIGN_SPEC → Repeating tasks). No design draws it, so it is plain buttons from the kit.
 * `oneDisabled`: "This one" can change only the date and time (DECISIONS → Tasks and Home).
 */
export function ScopeChoice({
  question,
  onPick,
  onCancel,
  oneDisabled = false,
  danger = false,
}: {
  question: string;
  onPick: (scope: EditScope) => void;
  onCancel: () => void;
  oneDisabled?: boolean;
  danger?: boolean;
}) {
  const variant = danger ? "danger" : "outline";
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-14 text-secondary">{question}</p>
      <Button variant={variant} size={52} fullWidth disabled={oneDisabled} onClick={() => onPick("one")}>
        This one
      </Button>
      {oneDisabled && <p className="text-12 text-muted">Only a new date or time can be saved for one day.</p>}
      <Button variant={variant} size={52} fullWidth onClick={() => onPick("future")}>
        This and future
      </Button>
      <Button variant={variant} size={52} fullWidth onClick={() => onPick("all")}>
        All
      </Button>
      <Button variant="white" size={46} textSize={14} weight="medium" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}
