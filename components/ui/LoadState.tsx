import { Button } from "./Button";
import { EmptyState } from "./EmptyState";

/**
 * Loading and "couldn't load" states. The designs draw none, so they use the app's greys, the
 * EmptyState layout and the primary button only (owner's OK, Phase 14).
 */

/** Grey shapes where a page is about to appear: a title, two cards and a few rows. */
export function LoadingBlocks() {
  return (
    <div role="status" className="flex w-full flex-col gap-5.5 px-5 pt-6 lg:px-9 lg:py-8">
      <span className="sr-only">Loading…</span>
      <div aria-hidden="true" className="flex animate-pulse flex-col gap-5.5 motion-reduce:animate-none lg:max-w-190">
        <div className="flex flex-col gap-2">
          <span className="h-3.5 w-32 rounded-full bg-chip" />
          <span className="h-7 w-52 rounded-full bg-chip" />
        </div>
        <span className="h-32 rounded-20 bg-surface" />
        <div className="flex flex-col gap-2.5">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-15 rounded-16 bg-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Something couldn't be loaded, with a way to try again. */
export function LoadProblem({
  title,
  body = "Check your connection and try again.",
  onRetry,
}: {
  title: string;
  body?: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="flex flex-1 items-center justify-center p-5">
      <EmptyState
        page
        title={title}
        body={body}
        actions={
          <Button size={46} onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </div>
  );
}

/** One grey line for a part of a page: loading, or couldn't load with a small Try again. */
export function LoadNote({
  status,
  loading,
  error,
  onRetry,
}: {
  status: "loading" | "ready" | "error";
  loading: string;
  error: string;
  onRetry: () => void;
}) {
  if (status === "ready") return null;
  if (status === "loading") {
    return (
      <p role="status" className="text-13 text-muted">
        {loading}
      </p>
    );
  }
  return (
    <div role="alert" className="flex items-center justify-between gap-3 text-13 text-muted">
      {error}
      <Button size={34} variant="soft" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
