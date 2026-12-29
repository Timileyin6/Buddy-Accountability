"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { BottomSheet, Button, ChoiceList, FormMessage, TextField, TimeField } from "@/components/ui";
import { changeEmail, changePassword, deleteAccount } from "@/lib/data/account";
import type { AuthResult } from "@/lib/data/auth";
import { durationLabel, endsBeforeStart, minuteRange } from "@/lib/data/format";
import { hourLabel } from "@/lib/data/rows";
import { useActions, useHasPassword, useSettings } from "@/lib/data/store";
import type { ShareLevel } from "@/lib/data/types";

/**
 * What the Settings rows open. The designs draw the rows only, so these use the app's own sheet
 * (a centred dialog on desktop), fields and buttons (owner's OK, Phase 14).
 */
export type SettingsSheet = "name" | "email" | "password" | "weekStart" | "taskLength" | "workHours" | "shareLevel" | "delete";

export function SettingsSheets({ open, onClose }: { open: SettingsSheet | null; onClose: () => void }) {
  switch (open) {
    case "name":
      return <NameSheet onClose={onClose} />;
    case "email":
      return <EmailSheet onClose={onClose} />;
    case "password":
      return <PasswordSheet onClose={onClose} />;
    case "weekStart":
      return <WeekStartSheet onClose={onClose} />;
    case "taskLength":
      return <TaskLengthSheet onClose={onClose} />;
    case "workHours":
      return <WorkHoursSheet onClose={onClose} />;
    case "shareLevel":
      return <ShareLevelSheet onClose={onClose} />;
    case "delete":
      return <DeleteSheet onClose={onClose} />;
    default:
      return null;
  }
}

type SheetProps = { onClose: () => void };

function Note({ children }: { children: ReactNode }) {
  return <p className="text-14 leading-[1.6] text-secondary">{children}</p>;
}

/** Fields, one message line and a button. `onSave` returns what went wrong; nothing means done. */
function FormSheet({
  title,
  cta = "Save",
  busyLabel = "Saving…",
  danger,
  onSave,
  onClose,
  children,
}: SheetProps & {
  title: string;
  cta?: string;
  busyLabel?: string;
  danger?: boolean;
  onSave: () => AuthResult | Promise<AuthResult>;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setResult({});
    let r: AuthResult;
    try {
      r = await onSave();
    } catch (err) {
      console.error(err);
      r = { error: "Something went wrong. Please try again." };
    }
    setBusy(false);
    setResult(r);
    if (!r.error && !r.notice) onClose();
  }

  return (
    // Not closable while saving, so a change is never left half seen.
    <BottomSheet open onClose={() => !busy && onClose()} title={title}>
      <form method="post" onSubmit={submit} noValidate className="flex flex-col gap-4.5">
        {children}
        <FormMessage error={result.error} notice={result.notice} />
        <div className="flex flex-col gap-2.5">
          <Button type="submit" size={52} variant={danger ? "danger" : "primary"} fullWidth disabled={busy}>
            {busy ? busyLabel : cta}
          </Button>
          {danger && (
            <Button size={48} variant="white" fullWidth disabled={busy} onClick={onClose}>
              Cancel
            </Button>
          )}
        </div>
      </form>
    </BottomSheet>
  );
}

function NameSheet({ onClose }: SheetProps) {
  const settings = useSettings();
  const { updateSettings } = useActions();
  const [name, setName] = useState(settings.name);
  return (
    <FormSheet
      title="Your name"
      onClose={onClose}
      onSave={() => {
        const next = name.trim();
        if (!next) return { error: "Please enter your name." };
        if (next !== settings.name) updateSettings({ name: next });
        return {};
      }}
    >
      <TextField label="Name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
    </FormSheet>
  );
}

/** Google-only accounts have no password here, so their email and password can't be changed in Buddy. */
function GoogleSheet({ title, children, onClose }: SheetProps & { title: string; children: ReactNode }) {
  return (
    <BottomSheet open onClose={onClose} title={title}>
      <Note>{children}</Note>
      <Button size={52} fullWidth onClick={onClose}>
        Done
      </Button>
    </BottomSheet>
  );
}

function EmailSheet({ onClose }: SheetProps) {
  const { email: current } = useSettings();
  const hasPassword = useHasPassword();
  const { emailChanged } = useActions();
  const [email, setEmail] = useState("");
  const [repeat, setRepeat] = useState("");
  const [password, setPassword] = useState("");
  if (!hasPassword) {
    return (
      <GoogleSheet title="Your email" onClose={onClose}>
        You sign in with Google as {current}, so your email can&apos;t be changed here.
      </GoogleSheet>
    );
  }
  return (
    <FormSheet
      title="Change email"
      onClose={onClose}
      onSave={async () => {
        const r = await changeEmail(current, email, repeat, password);
        if (!r.error && !r.notice) emailChanged(email.trim().toLowerCase());
        return r;
      }}
    >
      <Note>You sign in with {current}. After this you&apos;ll use the new email.</Note>
      <TextField label="New email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField label="New email again" type="email" autoComplete="off" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
      <TextField label="Current password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
    </FormSheet>
  );
}

function PasswordSheet({ onClose }: SheetProps) {
  const hasPassword = useHasPassword();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  if (!hasPassword) {
    return (
      <GoogleSheet title="Your password" onClose={onClose}>
        You sign in with Google, so there is no Buddy password to change.
      </GoogleSheet>
    );
  }
  return (
    <FormSheet title="Change password" onClose={onClose} onSave={() => changePassword(current, next)}>
      <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={next}
        onChange={(e) => setNext(e.target.value)}
      />
    </FormSheet>
  );
}

/** A list to pick from. Each pick is saved straight away. */
function ChoiceSheet<T extends string | number>({
  title,
  note,
  onClose,
  ...list
}: SheetProps & { title: string; note?: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <BottomSheet open onClose={onClose} title={title}>
      <ChoiceList label={title} {...list} />
      {note && <Note>{note}</Note>}
      <Button size={52} fullWidth onClick={onClose}>
        Done
      </Button>
    </BottomSheet>
  );
}

function WeekStartSheet({ onClose }: SheetProps) {
  const { weekStart } = useSettings();
  const { updateSettings } = useActions();
  return (
    <ChoiceSheet<"mon" | "sun">
      title="Week starts on"
      options={[
        { value: "mon", label: "Monday" },
        { value: "sun", label: "Sunday" },
      ]}
      value={weekStart}
      onChange={(v) => updateSettings({ weekStart: v })}
      onClose={onClose}
    />
  );
}

const LENGTHS = [30, 45, 60, 90, 120];

function TaskLengthSheet({ onClose }: SheetProps) {
  const { defaultTaskMinutes } = useSettings();
  const { updateSettings } = useActions();
  const lengths = LENGTHS.includes(defaultTaskMinutes) ? LENGTHS : [...LENGTHS, defaultTaskMinutes].sort((a, b) => a - b);
  return (
    <ChoiceSheet
      title="Default task length"
      options={lengths.map((m) => ({ value: m, label: durationLabel(m) }))}
      value={defaultTaskMinutes}
      onChange={(m) => updateSettings({ defaultTaskMinutes: m })}
      onClose={onClose}
    />
  );
}

function ShareLevelSheet({ onClose }: SheetProps) {
  const { shareLevel } = useSettings();
  const { updateSettings } = useActions();
  return (
    <ChoiceSheet<ShareLevel>
      title="Friends can see"
      note="This is for new partners. To change what a partner you already have sees, open their page and tap “…”. Private tasks are never shown."
      options={[
        { value: "full", label: "Task names" },
        { value: "busy", label: "Busy or free only" },
      ]}
      value={shareLevel}
      onChange={(v) => updateSettings({ shareLevel: v })}
      onClose={onClose}
    />
  );
}

const clock = (m: number) => hourLabel(`${Math.floor(m / 60)}:${m % 60}`);

function WorkHoursSheet({ onClose }: SheetProps) {
  const { workStart, workEnd } = useSettings();
  const { updateSettings } = useActions();
  const [text, setText] = useState(`${workStart} – ${workEnd}`);
  const [open, setOpen] = useState(true);
  return (
    <FormSheet
      title="Working hours"
      onClose={onClose}
      onSave={() => {
        if (endsBeforeStart(text)) return { error: "The end time must be after the start time." };
        const range = minuteRange(text);
        if (!range) return { error: "Write the times like 8 AM – 8 PM." };
        updateSettings({ workStart: clock(range.start), workEnd: clock(range.end) });
        return {};
      }}
    >
      <Note>The assistant plans inside these hours, and the calendar shows them.</Note>
      <div className="grid gap-3">
        <TimeField keepLength={false} label="Hours" value={text} onChange={setText} open={open} onOpenChange={setOpen} />
      </div>
    </FormSheet>
  );
}

function DeleteSheet({ onClose }: SheetProps) {
  const { email } = useSettings();
  const hasPassword = useHasPassword();
  const [proof, setProof] = useState("");
  return (
    <FormSheet
      danger
      title="Delete account?"
      cta="Delete my account"
      busyLabel="Deleting…"
      onClose={onClose}
      onSave={async () => {
        if (!proof.trim()) return { error: hasPassword ? "Please enter your password." : "Please type your email." };
        const r = await deleteAccount(proof);
        // Done: keep "Deleting…" up until the Sign in page replaces this one.
        return r.error ? r : new Promise<AuthResult>(() => {});
      }}
    >
      <Note>
        This removes your tasks, categories, focus time, assistant chat, partners and settings for good. It can&apos;t be
        undone. You can download your data first.
      </Note>
      {hasPassword ? (
        <TextField label="Your password" type="password" autoComplete="current-password" value={proof} onChange={(e) => setProof(e.target.value)} />
      ) : (
        <TextField label={`Type ${email} to confirm`} type="email" autoComplete="off" value={proof} onChange={(e) => setProof(e.target.value)} />
      )}
    </FormSheet>
  );
}
