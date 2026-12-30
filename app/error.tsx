"use client";

import { useEffect } from "react";
import { Button, EmptyState } from "@/components/ui";
import { forgetPlanner } from "@/lib/data/saved-planner";

/** Shown when a page crashes. Home is a full page load, so nothing broken is kept. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    forgetPlanner(); // in case the planner remembered on this device is what broke the page
  }, [error]);
  return (
    <main role="alert" className="flex h-dvh items-center justify-center p-5">
      <EmptyState
        page
        title="Something went wrong"
        body="Your saved tasks are safe. Try again, or go back to Home."
        actions={
          <div className="flex gap-2.5">
            <Button size={46} onClick={() => retry()}>
              Try again
            </Button>
            {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load drops whatever broke */}
            <Button size={46} variant="outline" onClick={() => window.location.assign("/")}>
              Go to Home
            </Button>
          </div>
        }
      />
    </main>
  );
}
