"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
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
 * Skip and "Get started" go to Home. "I already have an account" is left out: the person
 * has just signed up.
 */
export function WelcomeScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const cur = WELCOME_STEPS[step];
  const last = step === WELCOME_STEPS.length - 1;

  return (
    <div className="mx-auto flex h-dvh max-w-120 flex-col px-6 pt-6 pb-8">
      <div className="flex justify-end">
        <Link href="/" className="px-1 py-2.5 text-14 text-muted">
          Skip
        </Link>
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

      <Button size={54} fullWidth onClick={() => (last ? router.push("/") : setStep(step + 1))}>
        {last ? "Get started" : "Next"}
      </Button>
    </div>
  );
}
