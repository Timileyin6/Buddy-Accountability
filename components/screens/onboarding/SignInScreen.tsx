"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, FormMessage, SegmentedControl, TextField } from "@/components/ui";
import { BackButton } from "@/components/screens/BackButton";
import { signIn, signInWithGoogle, signUp, type AuthResult } from "@/lib/data/auth";
import { useHydrated } from "@/lib/utils/use-hydrated";

type Mode = "in" | "up";

const LINK_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled.",
  link: "That sign-in link didn't work. It may be old, or opened in a different browser. Please try again.",
};

/**
 * Sign in / Create account. Email + password and Google only: no Apple button (not at launch).
 * New accounts go on to Welcome (the proxy sends them there). `?next=` is where to return after.
 */
export function SignInScreen() {
  const params = useSearchParams();
  const next = params.get("next") ?? "/";
  const [mode, setMode] = useState<Mode>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuthResult>(() => ({ error: LINK_ERRORS[params.get("error") ?? ""] }));
  const up = mode === "up";
  const ready = useHydrated();

  async function run(action: () => Promise<AuthResult>) {
    setBusy(true);
    setResult({});
    const r = await action();
    setResult(r);
    // On success the page is leaving, so stay busy (no double taps).
    if (r.error || r.notice) setBusy(false);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    void run(() => (up ? signUp(name, email, password, next) : signIn(email, password, next)));
  }

  function switchMode(m: Mode) {
    setMode(m);
    setResult({});
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-120 flex-col gap-5.5 px-6 pt-6 pb-8">
      <BackButton fallback="/sign-in" />
      <div className="flex flex-col gap-2">
        <h1 className="text-28 font-semibold tracking-[-0.4px]">{up ? "Create your account" : "Welcome back"}</h1>
        <p className="text-14 text-muted">{up ? "It takes less than a minute." : "Sign in to see your day."}</p>
      </div>

      <SegmentedControl<Mode>
        size="large"
        shadow={false}
        label="Sign in or create an account"
        options={[
          { value: "in", label: "Sign in" },
          { value: "up", label: "Create account" },
        ]}
        value={mode}
        onChange={switchMode}
      />

      <form id="auth" method="post" onSubmit={submit} noValidate className="flex flex-col gap-3.5">
        {up && (
          <TextField
            size={50}
            label="Your name"
            placeholder="First name"
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        )}
        <TextField
          size={50}
          type="email"
          label="Email"
          placeholder="you@email.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          size={50}
          type="password"
          label="Password"
          placeholder="At least 8 characters"
          autoComplete={up ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {!up && (
          <Link href="/forgot-password" className="tap self-end text-13 text-secondary">
            Forgot password?
          </Link>
        )}
        <FormMessage error={result.error} notice={result.notice} />
      </form>

      <Button type="submit" form="auth" size={54} fullWidth disabled={busy || !ready}>
        {up ? "Create account" : "Sign in"}
      </Button>

      <div className="flex items-center gap-3 text-12 text-icon">
        <span aria-hidden="true" className="h-px flex-1 bg-divider" />
        or
        <span aria-hidden="true" className="h-px flex-1 bg-divider" />
      </div>

      <Button size={50} variant="outline" fullWidth disabled={busy || !ready} onClick={() => void run(() => signInWithGoogle(next))}>
        Continue with Google
      </Button>
    </main>
  );
}
