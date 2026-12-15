"use client";

import { Button, LightbulbIcon } from "@/components/ui";
import { hoursLabel } from "@/lib/data/format";
import { useActions, useCategories } from "@/lib/data/store";
import type { Stats, Suggestion } from "@/lib/data/types";
import { tint } from "@/lib/utils/color";
import { useRouter } from "next/navigation";

/** Hours per category with its colour, name and share of the total. */
export function useCategoryShares(stats: Stats) {
  const categories = useCategories();
  const total = stats.byCategory.reduce((a, c) => a + c.hours, 0);
  const max = Math.max(...stats.byCategory.map((c) => c.hours));
  return stats.byCategory.flatMap((c) => {
    const cat = categories.find((x) => x.id === c.categoryId);
    if (!cat) return [];
    return [
      {
        id: cat.id,
        name: cat.name,
        color: cat.color,
        hours: hoursLabel(c.hours),
        pct: `${Math.round((c.hours / total) * 100)}%`,
        /** Desktop bars are relative to the biggest category. */
        bar: c.hours / max,
      },
    ];
  });
}

/**
 * What each suggestion button does for now (Phase 13 makes them real):
 * the two reschedule ideas open the week, "Add buffers" turns the buffer setting on.
 */
export function useSuggestionAction() {
  const router = useRouter();
  const { updateSettings } = useActions();
  return (s: Suggestion) => {
    if (s.id === "buffer") updateSettings({ autoBuffer: true });
    else router.push("/calendar?view=week");
  };
}

/** Phone suggestion card: lightbulb tile, title, text, black button. */
export function SuggestionCard({ s }: { s: Suggestion }) {
  const act = useSuggestionAction();
  return (
    <div className="flex items-start gap-3 rounded-18 border-[1.5px] border-divider p-3.5">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-12"
        style={{ background: tint(s.color, "chip"), color: s.color }}
      >
        <LightbulbIcon size={18} />
      </span>
      <div className="flex flex-1 flex-col gap-2">
        <div className="text-14 leading-[1.4] font-medium">{s.title}</div>
        <div className="text-12 leading-[1.5] text-muted">{s.body}</div>
        <Button size={34} className="self-start" onClick={() => act(s)}>
          {s.cta}
        </Button>
      </div>
    </div>
  );
}
