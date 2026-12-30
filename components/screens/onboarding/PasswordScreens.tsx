"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button, FormMessage, TextField } from "@/components/ui";
import { BackButton } from "@/components/screens/BackButton";
import { sendPasswordReset, setNewPassword, type AuthResult } from "@/lib/data/auth";
import { useHydrated } from "@/lib/utils/use-hydrated";

/**
 * Forgot password and Choose a new password. Not in the designs: they follow the Sign in
 * screen's layout, sizes and text styles (owner chose to build the reset in Phase 6).
 */
function PasswordForm({
  title,
  sub,
  field,
  cta,
  back,
  onSubmit,
}: {
  title: string;
  sub: string;
  field: (value: string, set: (v: string) => void) => ReactNode;
  cta: string;
  back?: string;
  onSubmit: (value: string) => Promise<AuthResult>;
}) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult>({});
  const ready = useHydrated();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setResult({});
    const r = await onSubmit(value);
    setResult(r);
    if (r.error || r.notice) setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-120 flex-col gap-5.5 px-6 pt-6 pb-8">
      {back && <BackButton fallback={back} />}
      <div className="flex flex-col gap-2">
        <h1 className="text-28 font-semibold tracking-[-0.4px]">{title}</h1>
        <p className="text-14 text-muted">{sub}</p>
      </div>
      <form id="password" method="post" onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        {field(value, setValue)}
        <FormMessage error={result.error} notice={result.notice} />
      </form>
      <Button type="submit" form="password" size={54} fullWidth disabled={busy || !ready}>
        {cta}
      </Button>
    </main>
  );
}

export function ForgotPasswordScreen() {
  return (
    <PasswordForm
      title="Reset your password"
      sub="We'll email you a link to choose a new one."
      cta="Send reset link"
      back="/sign-in"
      onSubmit={sendPasswordReset}
      field={(value, set) => (
        <TextField
          size={50}
          type="email"
          label="Email"
          placeholder="you@email.com"
          autoComplete="email"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      )}
    />
  );
}

export function NewPasswordScreen() {
  return (
    <PasswordForm
      title="Choose a new password"
      sub="You'll use it the next time you sign in."
      cta="Save password"
      onSubmit={setNewPassword}
      field={(value, set) => (
        <TextField
          size={50}
          type="password"
          label="New password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      )}
    />
  );
}
