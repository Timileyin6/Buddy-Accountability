/** Stands in for `@supabase/functions-js` in the browser: Buddy calls none from there (next.config.ts → resolveAlias). */
export class FunctionsClient {
  constructor() {
    throw new Error("Edge Functions aren't available in the browser: see next.config.ts → resolveAlias.");
  }
}
export class FunctionsError extends Error {}
export class FunctionsFetchError extends FunctionsError {}
export class FunctionsHttpError extends FunctionsError {}
export class FunctionsRelayError extends FunctionsError {}
export const FunctionRegion = {};
