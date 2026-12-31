"use client";

import { Avatar, Button, LoadingBlocks, SettingsList, SettingsRow, StatTile } from "@/components/ui";
import { AppShell, PhoneBody, SectionTitle } from "@/components/screens/AppShell";
import { signOut } from "@/lib/data/auth";
import { hoursLabel } from "@/lib/data/format";
import { useCategories, useSettings } from "@/lib/data/store";
import { cn } from "@/lib/utils/cn";
import { later } from "@/components/screens/later";
import { NO_SUGGESTIONS_YET, NO_TIME_YET, ProfileNote, StatsNote, SuggestionCard, useProfileData, useStats, type ProfileData } from "./ProfileParts";

const ProfileDesktop = later(() => import("./ProfileDesktop").then((m) => m.ProfileDesktop), "desktop", <LoadingBlocks />);

export function ProfileScreen() {
  const data = useProfileData();
  return <AppShell tab="profile" phone={<ProfilePhone {...data} />} desktop={<ProfileDesktop {...data} />} />;
}

function ProfilePhone({ streak, suggestions }: ProfileData) {
  const settings = useSettings();
  const categories = useCategories();
  const { stats, load } = useStats("week");
  const max = Math.max(...(stats?.chart.map((d) => d.done) ?? []), 0);

  return (
    <PhoneBody className="gap-6 pt-6 pb-6">
      <div className="flex items-center gap-3.5">
        <Avatar name={settings.name} size={64} decorative />
        <div className="flex-1">
          <h1 className="text-22 font-semibold">{settings.name}</h1>
          <p className="text-13 text-muted">
            {[settings.email, settings.location].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Button href="/settings" variant="outline" size={38} radius={12}>
          Edit
        </Button>
      </div>

      <StatsNote {...load} />
      <div className="grid grid-cols-3 gap-2.5">
        <StatTile value={stats ? String(stats.tasksDone) : "–"} label="tasks done this week" />
        <StatTile value={stats ? hoursLabel(stats.hours) : "–"} label="time on tasks" />
        <StatTile value={streak ? String(streak.current) : "–"} label="day streak" />
      </div>

      <section className="flex flex-col gap-3.5">
        <SectionTitle title="Where your time goes" right={<span className="text-12 text-muted">This week</span>} />
        {stats && stats.byCategory.length === 0 && <ProfileNote>{NO_TIME_YET}</ProfileNote>}
        {stats && stats.byCategory.length > 0 && (
          <>
            <div aria-hidden="true" className="flex h-3.5 gap-0.5 overflow-hidden rounded-[7px]">
              {stats.byCategory.map((c) => (
                <span key={c.category.id} style={{ width: `${c.percent}%`, background: c.category.color }} />
              ))}
            </div>
            <ul className="flex flex-col gap-2.5">
              {stats.byCategory.map((c) => (
                <li key={c.category.id} className="flex items-center gap-2.5 text-14">
                  <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: c.category.color }} />
                  <span className="flex-1">{c.category.name}</span>
                  <span className="text-13 text-muted">{hoursLabel(c.hours)}</span>
                  <span className="w-10 text-right font-medium">{c.percent}%</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle title="Daily focus" />
        <ul className="grid h-27.5 grid-cols-7 items-end gap-2.5">
          {stats?.chart.map((d) => (
            <li key={d.name} className="flex h-full flex-col items-center justify-end gap-1.5">
              <span className="text-10 text-muted">{hoursLabel(d.done)}</span>
              <span
                aria-hidden="true"
                className={cn("w-full rounded-8", d.current ? "bg-primary" : "bg-border")}
                style={{ height: max ? Math.round((d.done / max) * 64) : 0 }}
              />
              <span className="text-11 text-muted">
                <span aria-hidden="true">{d.label[0]}</span>
                <span className="sr-only">{d.name}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2.5">
        <SectionTitle title="Suggestions for you" />
        {suggestions.length === 0 && <ProfileNote>{NO_SUGGESTIONS_YET}</ProfileNote>}
        {suggestions.map((s) => (
          <SuggestionCard key={s.id} s={s} />
        ))}
      </section>

      {/* "Connect Google or Apple Calendar" is hidden for now (DECISIONS #4). */}
      <SettingsList>
        <SettingsRow
          kind="list"
          label="Task colours"
          href="/settings/colours"
          right={
            <span aria-hidden="true" className="flex gap-1">
              {categories.slice(0, 4).map((c) => (
                <span key={c.id} className="size-3 rounded-full" style={{ background: c.color }} />
              ))}
            </span>
          }
        />
        <SettingsRow kind="list" label="Settings" href="/settings" right="Account, privacy, AI" />
        <SettingsRow
          kind="list"
          label="Notifications"
          href="/notifications"
          right={settings.reminders ? `${settings.reminderMinutes} min before` : "Off"}
        />
        <SettingsRow kind="list" label="Sign out" onClick={() => void signOut()} tone="signOut" />
      </SettingsList>
    </PhoneBody>
  );
}
