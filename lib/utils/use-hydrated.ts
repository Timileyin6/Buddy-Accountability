import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False in the first HTML and true once the page's code is running. Buttons that need code
 * (Sign in, Skip) stay disabled until then, so an early tap is never lost or sent as a plain form.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
