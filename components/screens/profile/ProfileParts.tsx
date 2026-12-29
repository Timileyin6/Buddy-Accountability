"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, LightbulbIcon, LoadNote } from "@/components/ui";
import { buildStats, statsPeriod } from "@/lib/data/stats";
import { useActions, useLoadRange, useNow, useProfileExtras, useSettings, useTasks } from "@/lib/data/store";
import { buildSuggestions } from "@/lib/data/suggestions";
import type { Stats, StatsRange, Streak, Suggestion } from "@/lib/data/types";
import { tint } from "@/lib/utils/color";

export type ProfileData = { streak: Streak | null; suggestions: Suggestion[] };

/** What the phone and desktop Profile share, loaded once. */
export function useProfileData(): ProfileData {
  const tasks = useTasks();
  const now = useNow();
  const { autoBuffer } = useSettings();
  const { streak, focus } = useProfileExtras();
  // As it was when Profile opened, so "Add buffers" can say it worked instead of vanishing.
  const [hadBuffer] = useState(autoBuffer);
  const suggestions = useMemo(() => buildSuggestions(tasks, focus, now, hadBuffer), [tasks, focus, now, hadBuffer]);
  return { streak, suggestions };
}

/** The numbers for a range; null while its tasks are loading or when they couldn't be loaded (`load`). */
export function useStats(range: StatsRange): { stats: Stats | null; load: ReturnType<typeof useLoadRange> } {
  const tasks = useTasks();
  const now = useNow();
  const { weekStart } = useSettings();
  const period = statsPeriod(range, now, weekStart);
  const load = useLoadRange({ from: period.previousStart, to: period.end });
  const loaded = load.status === "ready";
  const stats = useMemo(() => (loaded ? buildStats(tasks, range, now, weekStart) : null), [loaded, tasks, range, now, weekStart]);
  return { stats, load };
}

/** Above the numbers while they load, or when they couldn't be loaded. */
export function StatsNote({ status, retry }: ReturnType<typeof useLoadRange>) {
  return <LoadNote status={status} loading="Working out your numbers…" error="Couldn't load your numbers." onRetry={retry} />;
}

/** The grey line where there is nothing to show yet. */
export function ProfileNote({ children }: { children: string }) {
  return <p className="text-13 text-muted">{children}</p>;
}

export const NO_TIME_YET = "Finish a task to see where your time goes.";
export const NO_SUGGESTIONS_YET = "Suggestions appear here once Buddy has seen a few weeks of your tasks.";

/** The black button: turns the buffer on, or opens the assistant with a plan to Keep or Undo. */
function SuggestionButton({ s, size }: { s: Suggestion; size: "phone" | "desktop" }) {
  const router = useRouter();
  const { updateSettings, planSuggestion } = useActions();
  const { autoBuffer } = useSettings();
  const [busy, setBusy] = useState(false);
  const { action } = s;
  const buffersOn = action.type === "buffer" && autoBuffer;

  async function act() {
    if (action.type === "buffer") return updateSettings({ autoBuffer: true });
    setBusy(true);
    const planned = await planSuggestion(action);
    setBusy(false);
    if (planned) router.push("/?assistant=1");
  }

  const look = size === "phone" ? ({ size: 34 } as const) : ({ size: 36, radius: 10, padding: "px-3.5" } as const);
  return (
    <Button {...look} className="self-start" disabled={busy || buffersOn} onClick={() => void act()}>
      {buffersOn ? "Buffers are on" : s.cta}
    </Button>
  );
}

/** Phone suggestion card: lightbulb tile, title, text, black button. */
export function SuggestionCard({ s }: { s: Suggestion }) {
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
        <SuggestionButton s={s} size="phone" />
      </div>
    </div>
  );
}

/** Desktop suggestion: a tile tinted with the category's colour. */
export function SuggestionTile({ s }: { s: Suggestion }) {
  return (
    <div className="flex flex-col gap-2 rounded-18 p-4.5" style={{ background: tint(s.color, "desktopSuggestion") }}>
      <div className="text-14 leading-[1.4] font-semibold">{s.desktopTitle}</div>
      <div className="flex-1 text-13 leading-[1.5] text-secondary">{s.body}</div>
      <SuggestionButton s={s} size="desktop" />
    </div>
  );
}
