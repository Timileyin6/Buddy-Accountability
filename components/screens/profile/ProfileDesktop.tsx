"use client";

import { useState } from "react";
import { Avatar, Button, ProgressBar, SegmentedControl, StatTile } from "@/components/ui";
import { DesktopFrame, DesktopMain } from "@/components/screens/DesktopFrame";
import { hoursLabel } from "@/lib/data/format";
import { STATS, SUGGESTIONS } from "@/lib/data/mock";
import { useSettings } from "@/lib/data/store";
import type { Suggestion } from "@/lib/data/types";
import { tint } from "@/lib/utils/color";
import { useCategoryShares, useSuggestionAction } from "./ProfileParts";

type Range = "week" | "month" | "year";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
/** The chart's bars: 6 hours = 140px, as in the design. */
const BAR_PX_PER_HOUR = 140 / 6;

/**
 * DesktopProfile: stats with trends, time by category, planned vs done per day, suggestions.
 * Week / Month / Year picks the range; until stats come from the database (Phase 13)
 * every range shows the sample week.
 */
export function ProfileDesktop() {
  const settings = useSettings();
  const shares = useCategoryShares(STATS);
  const [range, setRange] = useState<Range>("week");

  return (
    <DesktopFrame active="profile">
      <DesktopMain>
        <div className="flex flex-wrap items-center gap-4.5">
          <Avatar name={settings.name} size={72} decorative />
          <div className="flex-1">
            <h1 className="text-28 font-semibold">{settings.name}</h1>
            <p className="text-14 text-muted">
              {[settings.email, settings.location, `Member since ${settings.memberSince}`].filter(Boolean).join(" · ")}
            </p>
          </div>
          <SegmentedControl<Range>
            size="desktop"
            shadow={false}
            label="Range"
            className="w-72"
            options={[
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
              { value: "year", label: "Year" },
            ]}
            value={range}
            onChange={setRange}
          />
          <Button href="/settings" variant="outline" size={42}>
            Settings
          </Button>
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
          <StatTile size="desktop" value={String(STATS.tasksDone)} label="tasks done" trend={STATS.tasksDoneTrend} trendTone="up" />
          <StatTile size="desktop" value={hoursLabel(STATS.hours)} label="time on tasks" trend={STATS.hoursTrend} trendTone="up" />
          <StatTile
            size="desktop"
            value={`${STATS.completion}%`}
            label="of plans completed"
            trend={STATS.completionTrend}
            trendTone="down"
          />
          <StatTile size="desktop" value={`${STATS.streak} days`} label="current streak" trend={`Best: ${STATS.bestStreak} days`} />
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(360px,1fr))] gap-6">
          <section className="flex flex-col gap-4 rounded-22 border-[1.5px] border-divider p-5.5">
            <h2 className="text-17 font-semibold">Where your time goes</h2>
            {shares.map((c) => (
              <div key={c.id} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-14">
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="size-2.5 rounded-3" style={{ background: c.color }} />
                    {c.name}
                  </span>
                  <span className="text-secondary">
                    {c.hours} · <b className="font-semibold text-primary">{c.pct}</b>
                  </span>
                </div>
                <ProgressBar value={c.bar} color={c.color} height={10} track="chip" label={`${c.name}: ${c.hours}`} />
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-4 rounded-22 border-[1.5px] border-divider p-5.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-17 font-semibold">Focus hours per day</h2>
              <span className="text-12 text-muted">Planned vs done</span>
            </div>
            <ul className="grid h-50 grid-cols-7 items-end gap-3.5">
              {STATS.done.map((done, i) => (
                <li key={DAYS[i]} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="text-11 text-muted">{hoursLabel(done)}</span>
                  <span aria-hidden="true" className="flex w-full items-end justify-center gap-1">
                    <span className="w-2/5 rounded-6 bg-border" style={{ height: Math.round(STATS.planned[i] * BAR_PX_PER_HOUR) }} />
                    <span className="w-2/5 rounded-6 bg-primary" style={{ height: Math.round(done * BAR_PX_PER_HOUR) }} />
                  </span>
                  <span className="text-12 text-muted">
                    <span aria-hidden="true">{DAYS[i]}</span>
                    <span className="sr-only">
                      {FULL_DAYS[i]}: {hoursLabel(STATS.planned[i])} planned
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div aria-hidden="true" className="flex gap-4 text-12 text-secondary">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-3 bg-border" />
                Planned
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-3 bg-primary" />
                Done
              </span>
            </div>
          </section>
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="text-17 font-semibold">Suggestions for you</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3.5">
            {SUGGESTIONS.map((s) => (
              <SuggestionTile key={s.id} s={s} />
            ))}
          </div>
        </section>
      </DesktopMain>
    </DesktopFrame>
  );
}

function SuggestionTile({ s }: { s: Suggestion }) {
  const act = useSuggestionAction();
  return (
    <div className="flex flex-col gap-2 rounded-18 p-4.5" style={{ background: tint(s.color, "desktopSuggestion") }}>
      <div className="text-14 leading-[1.4] font-semibold">{s.desktopTitle}</div>
      <div className="flex-1 text-13 leading-[1.5] text-secondary">{s.desktopBody}</div>
      <Button size={36} radius={10} padding="px-3.5" className="self-start" onClick={() => act(s)}>
        {s.cta}
      </Button>
    </div>
  );
}
