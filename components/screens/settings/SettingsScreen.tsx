"use client";

import { Button, SettingsGroup, SettingsRow } from "@/components/ui";
import { SubpageHeader } from "@/components/screens/BackButton";
import { durationLabel } from "@/lib/data/format";
import { useActions, useSettings } from "@/lib/data/store";
import type { Settings } from "@/lib/data/types";

const LENGTHS = [30, 45, 60, 90, 120];

/**
 * The settings groups. Rows that change something the app already uses work now (week
 * start, default length, what friends see, every toggle); name, email, password, working
 * hours, download and delete are finished in Phase 14.
 */
export function useSettingsGroups() {
  const s = useSettings();
  const { updateSettings } = useActions();
  const toggle = (key: keyof Settings) => (on: boolean) => updateSettings({ [key]: on });

  return {
    account: (
      <SettingsGroup title="Account">
        <SettingsRow kind="value" label="Name" value={s.name} />
        <SettingsRow kind="value" label="Email" value={s.email} />
        <SettingsRow kind="value" label="Password" value="Change" />
      </SettingsGroup>
    ),
    planning: (
      <SettingsGroup title="Planning">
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
      <SettingsGroup title="Notifications">
        <SettingsRow
          kind="toggle"
          label="Task reminders"
          hint={`${s.reminderMinutes} minutes before each task`}
          checked={s.reminders}
          onChange={toggle("reminders")}
        />
        <SettingsRow kind="toggle" label="Morning summary" hint="Your day at a glance at 7 AM" checked={s.morningSummary} onChange={toggle("morningSummary")} />
        <SettingsRow kind="toggle" label="Friend activity" hint="Cheers, nudges and new partners" checked={s.friendActivity} onChange={toggle("friendActivity")} />
      </SettingsGroup>
    ),
    privacy: (
      <SettingsGroup title="Privacy and AI">
        <SettingsRow
          kind="value"
          label="Friends can see"
          value={s.shareLevel === "full" ? "Task names" : "Busy or free only"}
          onClick={() => updateSettings({ shareLevel: s.shareLevel === "full" ? "busy" : "full" })}
        />
        <SettingsRow
          kind="toggle"
          label="Let AI learn from my habits"
          hint="Used for suggestions on your profile. Never shared."
          checked={s.aiLearning}
          onChange={toggle("aiLearning")}
        />
        <SettingsRow kind="value" label="Download my data" value="" />
      </SettingsGroup>
    ),
    remove: (
      <Button size={50} variant="danger" fullWidth>
        Delete account
      </Button>
    ),
  };
}

export function SettingsScreen() {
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
