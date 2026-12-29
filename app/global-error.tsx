"use client";

import "./globals.css";
import ErrorPage from "./error";

/** The same page for a crash in the outermost layout, which it replaces (so it needs html and body). */
export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="bg-background font-sans text-primary">
        <title>Something went wrong · Buddy</title>
        <ErrorPage {...props} />
      </body>
    </html>
  );
}
