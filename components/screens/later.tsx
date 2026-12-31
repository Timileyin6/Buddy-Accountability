"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";

/**
 * A part of the app whose code is downloaded separately, so the first page doesn't wait for it.
 * - "idle": fetched quietly once the page has loaded, so it opens at once when tapped
 * - "desktop": fetched straight away on wide screens, and only when needed on phones
 * `waiting` shows in the moment before it has arrived. If it can't be downloaded, the error page
 * (app/error.tsx) offers Try again.
 */
export function later<P extends object>(
  load: () => Promise<ComponentType<P>>,
  when: "idle" | "desktop",
  waiting: ReactNode = null,
): ComponentType<P> {
  let Loaded: ComponentType<P> | null = null;
  let loading: Promise<void> | null = null;
  const fetchIt = () =>
    (loading ??= load().then(
      (c) => {
        Loaded = c;
      },
      (e) => {
        loading = null; // so it can be tried again
        throw e;
      },
    ));
  const quietly = () => void fetchIt().catch(() => {});

  if (typeof window !== "undefined") {
    if (when === "desktop") {
      if (window.matchMedia("(min-width: 1024px)").matches) quietly();
    } else {
      // Well after the first tasks are on screen: Safari has no requestIdleCallback.
      const soon = () => setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(quietly) : quietly()), 1500);
      if (document.readyState === "complete") soon();
      else window.addEventListener("load", soon, { once: true });
    }
  }

  return function Later(props: P) {
    const [here, setHere] = useState(() => Loaded !== null);
    const [error, setError] = useState<unknown>(null);
    useEffect(() => {
      if (here) return;
      let live = true;
      fetchIt().then(
        () => live && setHere(true),
        (e) => live && setError(e),
      );
      return () => {
        live = false;
      };
    }, [here]);
    if (error) throw error;
    return Loaded ? <Loaded {...props} /> : waiting;
  };
}
