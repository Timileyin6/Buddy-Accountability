"use client";

import { useState } from "react";
import { Avatar, Button, ProgressBar, SegmentedControl, StatTile } from "@/components/ui";
import { DesktopFrame, DesktopMain } from "@/components/screens/DesktopFrame";
import { hoursLabel } from "@/lib/data/format";
import { useSettings } from "@/lib/data/store";
import type { StatsRange } from "@/lib/data/types";
import { cn } from "@/lib/utils/cn";
import { NO_SUGGESTIONS_YET, NO_TIME_YET, ProfileNote, StatsNote, SuggestionTile, useStats, type ProfileData } from "./ProfileParts";

/** The chart: 6 hours = 140px, as in the design. More than 6 hours in a column shrinks them all to fit. */
const CHART_PX = 140;
const CHART_HOURS = 6;
const COLUMN: Record<StatsRange, string> = { week: "day", month: "week", year: "month" };

const daysLabel = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

/**
 * DesktopProfile: stats with the change from the period before, time by category, planned vs
 * done, suggestions. Week / Month / Year picks the period for all of them but the suggestions.
 */
export function ProfileDesktop({ streak, suggestions }: ProfileData) {
  const settings = useSettings();
  const [range, setRange] = useState<StatsRange>("week");
  const { stats, load } = useStats(range);
  const top = Math.max(CHART_HOURS, ...(stats?.chart.flatMap((c) => [c.planned, c.done]) ?? []));
  const px = (hours: number) => Math.round((hours / top) * CHART_PX);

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
          <SegmentedControl<StatsRange>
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

        <StatsNote {...load} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
          <StatTile
            size="desktop"
            value={stats ? String(stats.tasksDone) : "–"}
            label="tasks done"
            trend={stats?.tasksDoneTrend?.text}
            trendTone={stats?.tasksDoneTrend?.tone}
          />
          <StatTile
            size="desktop"
            value={stats ? hoursLabel(stats.hours) : "–"}
            label="time on tasks"
            trend={stats?.hoursTrend?.text}
            trendTone={stats?.hoursTrend?.tone}
          />
          <StatTile
            size="desktop"
            value={stats && stats.completion !== null ? `${stats.completion}%` : "–"}
            label="of plans completed"
            trend={stats?.completionTrend?.text}
            trendTone={stats?.completionTrend?.tone}
          />
          <StatTile
            size="desktop"
            value={streak ? daysLabel(streak.current) : "–"}
            label="current streak"
            trend={streak ? `Best: ${daysLabel(streak.best)}` : undefined}
          />
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(360px,1fr))] gap-6">
          <section className="flex flex-col gap-4 rounded-22 border-[1.5px] border-divider p-5.5">
            <h2 className="text-17 font-semibold">Where your time goes</h2>
            {stats?.byCategory.length === 0 && <ProfileNote>{NO_TIME_YET}</ProfileNote>}
            {stats?.byCategory.map(({ category: c, ...share }) => (
              <div key={c.id} className="flex flex-col gap-1.5">
                <div className="flex justify-between text-14">
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className="size-2.5 rounded-3" style={{ background: c.color }} />
                    {c.name}
                  </span>
                  <span className="text-secondary">
                    {hoursLabel(share.hours)} · <b className="font-semibold text-primary">{share.percent}%</b>
                  </span>
                </div>
                <ProgressBar
                  value={share.ofLargest}
                  color={c.color}
                  height={10}
                  track="chip"
                  label={`${c.name}: ${hoursLabel(share.hours)}`}
                />
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-4 rounded-22 border-[1.5px] border-divider p-5.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-17 font-semibold">Focus hours per {COLUMN[range]}</h2>
              <span className="text-12 text-muted">Planned vs done</span>
            </div>
            <ul
              className={cn("grid h-50 items-end", range === "year" ? "gap-1.5" : "gap-3.5")}
              style={{ gridTemplateColumns: `repeat(${stats?.chart.length ?? 7}, minmax(0, 1fr))` }}
            >
              {stats?.chart.map((c) => (
                <li key={c.name} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="text-11 text-muted">{hoursLabel(c.done)}</span>
                  <span aria-hidden="true" className="flex w-full items-end justify-center gap-1">
                    <span className="w-2/5 rounded-6 bg-border" style={{ height: px(c.planned) }} />
                    <span className="w-2/5 rounded-6 bg-primary" style={{ height: px(c.done) }} />
                  </span>
                  <span className="text-12 whitespace-nowrap text-muted">
                    <span aria-hidden="true">{c.label}</span>
                    <span className="sr-only">
                      {c.name}: {hoursLabel(c.planned)} planned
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
          {suggestions.length === 0 && <ProfileNote>{NO_SUGGESTIONS_YET}</ProfileNote>}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3.5">
            {suggestions.map((s) => (
              <SuggestionTile key={s.id} s={s} />
            ))}
          </div>
        </section>
      </DesktopMain>
    </DesktopFrame>
  );
}
