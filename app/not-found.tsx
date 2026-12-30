import type { Metadata } from "next";
import { Button, EmptyState } from "@/components/ui";

export const metadata: Metadata = { title: "Page not found · Buddy" };

/** Any address that isn't a page. */
export default function NotFound() {
  return (
    <main className="flex h-dvh items-center justify-center p-5">
      <EmptyState
        page
        title="This page doesn't exist"
        body="Check the address, or go back to your planner."
        actions={
          <Button href="/" size={46}>
            Go to Home
          </Button>
        }
      />
    </main>
  );
}
