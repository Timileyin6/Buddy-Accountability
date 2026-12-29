"use client";

import { Button, SettingsGroup, SettingsRow } from "@/components/ui";
import { AppShell } from "@/components/screens/AppShell";
import { SubpageHeader } from "@/components/screens/BackButton";
import { DesktopSubpage } from "@/components/screens/DesktopFrame";
import { signOut } from "@/lib/data/auth";
import { durationLabel } from "@/lib/data/format";
import { useActions, useSettings } from "@/lib/data/store";
import type { Settings } from "@/lib/data/types";

const LENGTHS = [30, 45, 60, 90, 120];

/**
 * The settings groups. Rows that change something the app already uses work now (week
 * start, default length, what friends see, every toggle); name, email, password, working
 * hours, download and delete are finished in Phase 14.
 */
export function useSettingsGroups(desktop = false) {
  const s = useSettings();
  const { updateSettings } = useActions();
  const toggle = (key: keyof Settings) => (on: boolean) => updateSettings({ [key]: on });

  return {
    account: (
      <SettingsGroup title="Account" desktop={desktop}>
        <SettingsRow kind="value" label="Name" value={s.name} />
        <SettingsRow kind="value" label="Email" value={s.email} />
        <SettingsRow kind="value" label="Password" value="Change" />
      </SettingsGroup>
    ),
    planning: (
      <SettingsGroup title="Planning" desktop={desktop}>
        <SettingsRow
          kind="value"
          label="Week starts on"
          value={s.weekStart === "mon" ? "Monday" : "Sunday"}
          onClick={() => updateSettings({ weekStart: s.weekStart === "mon" ? "sun" : "mon" })}
        />
        <SettingsRow
          kind="value"
          label="Default task length"
          value={durationLabel(s.defaultTaskMinutes)}
          onClick={() =>
            updateSettings({ defaultTaskMinutes: LENGTHS[(LENGTHS.indexOf(s.defaultTaskMinutes) + 1) % LENGTHS.length] })
          }
        />
        <SettingsRow kind="value" label="Working hours" value={`${s.workStart} – ${s.workEnd}`} />
        <SettingsRow
          kind="toggle"
          label="Add buffer between tasks"
          hint="10 minutes after anything longer than an hour"
          checked={s.autoBuffer}
          onChange={toggle("autoBuffer")}
        />
      </SettingsGroup>
    ),
    notifications: (
      <SettingsGroup title="Notifications" desktop={desktop}>
        <SettingsRow
          kind="toggle"
          label="Task reminders"
          hint={`${s.reminderMinutes} minutes before each task`}
          checked={s.reminders}
          onChange={toggle("reminders")}
        />
        <SettingsRow kind="toggle" label="Morning summary" hint="Your day at a glance at 7 AM" checked={s.morningSummary} onChange={toggle("morningSummary")} />
        {/* DECISIONS #4: weekly summary and streak notifications, each with a toggle (as DesktopSettings). */}
        <SettingsRow
          kind="toggle"
          label="Weekly summary"
          hint="Your week in review, Sundays at 6 PM"
          checked={s.weeklySummary}
          onChange={toggle("weeklySummary")}
        />
        <SettingsRow kind="toggle" label="Streak alerts" hint="When you reach a new streak" checked={s.streakAlerts} onChange={toggle("streakAlerts")} />
        <SettingsRow kind="toggle" label="Friend activity" hint="Cheers, nudges and new partners" checked={s.friendActivity} onChange={toggle("friendActivity")} />
      </SettingsGroup>
    ),
    privacy: (
      <SettingsGroup title="Privacy and AI" desktop={desktop}>
        <SettingsRow
          kind="value"
          label="Friends can see"
          hint={desktop ? "Default for all partners. Change one partner from their page." : undefined}
          value={s.shareLevel === "full" ? "Task names" : "Busy or free only"}
          onClick={() => updateSettings({ shareLevel: s.shareLevel === "full" ? "busy" : "full" })}
        />
        <SettingsRow
          kind="toggle"
          label="Let AI learn from my habits"
          hint="Used for suggestions and planning. Never shared with friends."
          checked={s.aiLearning}
          onChange={toggle("aiLearning")}
        />
        <SettingsRow kind="value" label="Download my data" value="" />
      </SettingsGroup>
    ),
    remove: (
      <Button size={50} variant="danger" fullWidth={!desktop} padding={desktop ? "px-6" : undefined}>
        Delete account
      </Button>
    ),
  };
}

export function SettingsScreen() {
  return <AppShell phone={<SettingsPhone />} desktop={<SettingsDesktop />} />;
}

function SettingsPhone() {
  const g = useSettingsGroups();
  return (
    <div className="flex h-dvh flex-col">
      <SubpageHeader title="Settings" fallback="/profile" />
      <main className="flex min-h-0 flex-1 flex-col gap-5.5 overflow-y-auto px-5 pb-7">
        {g.account}
        {g.planning}
        {g.notifications}
        {g.privacy}
        {g.remove}
      </main>
    </div>
  );
}

/** DesktopSettings: two columns, then Sign out and Delete account. */
function SettingsDesktop() {
  const g = useSettingsGroups(true);
  return (
    <DesktopSubpage active="profile" title="Settings" fallback="/profile" width={980}>
      <div className="grid grid-cols-2 items-start gap-6">
        <div className="flex flex-col gap-6">
          {g.account}
          {g.planning}
        </div>
        <div className="flex flex-col gap-6">
          {g.notifications}
          {g.privacy}
        </div>
      </div>
      <div className="flex gap-3">
        <Button onClick={() => void signOut()} variant="outline" size={50} padding="px-6">
          Sign out
        </Button>
        {g.remove}
      </div>
    </DesktopSubpage>
  );
}
