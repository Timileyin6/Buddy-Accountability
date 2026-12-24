"use client";

import { Avatar, Button, SettingsList, SettingsRow, StatTile } from "@/components/ui";
import { AppShell, PhoneBody, SectionTitle } from "@/components/screens/AppShell";
import { signOut } from "@/lib/data/auth";
import { hoursLabel } from "@/lib/data/format";
import { STATS, SUGGESTIONS } from "@/lib/data/mock";
import { useCategories, useSettings } from "@/lib/data/store";
import { cn } from "@/lib/utils/cn";
import { ProfileDesktop } from "./ProfileDesktop";
import { SuggestionCard, useCategoryShares } from "./ProfileParts";

export function ProfileScreen() {
  return <AppShell tab="profile" phone={<ProfilePhone />} desktop={<ProfileDesktop />} />;
}

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

function ProfilePhone() {
  const settings = useSettings();
  const categories = useCategories();
  const shares = useCategoryShares(STATS);
  const max = Math.max(...STATS.done);

  return (
    <PhoneBody className="gap-6 pt-6 pb-6">
      <div className="flex items-center gap-3.5">
        <Avatar name={settings.name} size={64} decorative />
        <div className="flex-1">
          <h1 className="text-22 font-semibold">{settings.name}</h1>
          <p className="text-13 text-muted">
            {settings.email} · {settings.location}
          </p>
        </div>
        <Button href="/settings" variant="outline" size={38} radius={12}>
          Edit
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <StatTile value={String(STATS.tasksDone)} label="tasks done this week" />
        <StatTile value={hoursLabel(STATS.hours)} label="time on tasks" />
        <StatTile value={String(STATS.streak)} label="day streak" />
      </div>

      <section className="flex flex-col gap-3.5">
        <SectionTitle title="Where your time goes" right={<span className="text-12 text-muted">This week</span>} />
        <div aria-hidden="true" className="flex h-3.5 gap-0.5 overflow-hidden rounded-[7px]">
          {shares.map((c) => (
            <span key={c.id} style={{ width: c.pct, background: c.color }} />
          ))}
        </div>
        <ul className="flex flex-col gap-2.5">
          {shares.map((c) => (
            <li key={c.id} className="flex items-center gap-2.5 text-14">
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: c.color }} />
              <span className="flex-1">{c.name}</span>
              <span className="text-13 text-muted">{c.hours}</span>
              <span className="w-10 text-right font-medium">{c.pct}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <SectionTitle title="Daily focus" />
        <ul className="grid h-27.5 grid-cols-7 items-end gap-2.5">
          {STATS.done.map((h, i) => (
            <li key={i} className="flex h-full flex-col items-center justify-end gap-1.5">
              <span className="text-10 text-muted">{hoursLabel(h)}</span>
              <span
                aria-hidden="true"
                className={cn("w-full rounded-8", i === 0 ? "bg-primary" : "bg-border")}
                style={{ height: Math.round((h / max) * 64) }}
              />
              <span className="text-11 text-muted">
                <span aria-hidden="true">{DAY_LETTERS[i]}</span>
                <span className="sr-only">{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2.5">
        <SectionTitle title="Suggestions for you" />
        {SUGGESTIONS.map((s) => (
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
