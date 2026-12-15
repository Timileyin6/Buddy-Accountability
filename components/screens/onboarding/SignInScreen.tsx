"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, SegmentedControl, TextField } from "@/components/ui";
import { BackButton } from "@/components/screens/BackButton";

type Mode = "in" | "up";

/**
 * Sign in / Create account. Email + password and Google only: no Apple button (not at launch).
 * Nothing is checked yet (Phase 6 adds real accounts): Sign in goes to Home and Create
 * account goes to Welcome, as new accounts will (DECISIONS #6).
 */
export function SignInScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("in");
  const up = mode === "up";

  function submit(e: FormEvent) {
    e.preventDefault();
    router.push(up ? "/welcome" : "/");
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-120 flex-col gap-5.5 px-6 pt-6 pb-8">
      <BackButton fallback="/" />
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
        onChange={setMode}
      />

      <form id="auth" onSubmit={submit} className="flex flex-col gap-3.5">
        {up && <TextField size={50} label="Your name" placeholder="First name" autoComplete="given-name" />}
        <TextField size={50} type="email" label="Email" placeholder="you@email.com" autoComplete="email" />
        <TextField
          size={50}
          type="password"
          label="Password"
          placeholder="At least 8 characters"
          autoComplete={up ? "new-password" : "current-password"}
        />
        {!up && (
          <button type="button" className="self-end text-13 text-secondary">
            Forgot password?
          </button>
        )}
      </form>

      <Button type="submit" form="auth" size={54} fullWidth>
        {up ? "Create account" : "Sign in"}
      </Button>

      <div className="flex items-center gap-3 text-12 text-icon">
        <span aria-hidden="true" className="h-px flex-1 bg-divider" />
        or
        <span aria-hidden="true" className="h-px flex-1 bg-divider" />
      </div>

      <Button size={50} variant="outline" fullWidth onClick={() => router.push(up ? "/welcome" : "/")}>
        Continue with Google
      </Button>
    </div>
  );
}
