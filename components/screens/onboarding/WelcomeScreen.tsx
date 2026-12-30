"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, FormMessage } from "@/components/ui";
import { finishWelcome } from "@/lib/data/auth";
import { useHydrated } from "@/lib/utils/use-hydrated";
import { WELCOME_STEPS } from "@/lib/data/mock";
import { cn } from "@/lib/utils/cn";

/** The three tilted pills of the picture, in Research / Classes / Health colours. */
const PILLS = [
  { className: "left-7.5 top-14 w-52.5 -rotate-6 bg-research text-white" },
  { className: "left-17.5 top-31 w-50 rotate-4 bg-classes text-primary" },
  { className: "left-10 top-48 w-47.5 -rotate-3 bg-health text-primary" },
];

/**
 * Welcome: three steps, shown once after a new account is created (DECISIONS #6).
 * Skip and "Get started" mark Welcome as done (so it never shows again) and go to Home, or to
 * `?next=` (e.g. an invite link opened before signing up). "I already have an account" is left
 * out: the person has just signed up.
 */
export function WelcomeScreen() {
  const next = useSearchParams().get("next") ?? "/";
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const ready = useHydrated();
  const cur = WELCOME_STEPS[step];
  const last = step === WELCOME_STEPS.length - 1;

  async function finish() {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const r = await finishWelcome(next);
    if (r.error) {
      setError(r.error);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex h-dvh max-w-120 flex-col px-6 pt-6 pb-8">
      <div className="flex justify-end">
        <button type="button" onClick={finish} disabled={busy || !ready} className="tap px-1 py-2.5 text-14 text-muted">
          Skip
        </button>
      </div>

      <div aria-hidden="true" className="flex flex-1 items-center justify-center">
        <div className="relative size-75">
          <div className="absolute inset-5 rounded-full bg-surface" />
          {PILLS.map((p, i) => (
            <div key={i} className={cn("absolute flex h-14 items-center rounded-16 px-4 text-14 font-medium", p.className)}>
              {cur.pills[i]}
            </div>
          ))}
        </div>
      </div>

      <div className="mb-7 flex flex-col gap-2.5" aria-live="polite">
        <h1 className="text-30 leading-[1.2] font-semibold tracking-[-0.5px]">{cur.heading}</h1>
        <p className="text-15 leading-[1.6] text-secondary">{cur.body}</p>
      </div>

      <div className="mb-6 flex gap-1.5" role="img" aria-label={`Step ${step + 1} of ${WELCOME_STEPS.length}`}>
        {WELCOME_STEPS.map((_, i) => (
          <span key={i} className={cn("h-1.5 rounded-full", i === step ? "w-6 bg-primary" : "w-1.5 bg-toggle-off")} />
        ))}
      </div>

      {error && (
        <div className="mb-3">
          <FormMessage error={error} />
        </div>
      )}

      <Button size={54} fullWidth disabled={busy || !ready} onClick={() => (last ? finish() : setStep(step + 1))}>
        {last ? "Get started" : "Next"}
      </Button>
    </main>
  );
}
