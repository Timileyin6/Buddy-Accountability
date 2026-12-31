/**
 * Stands in for `@supabase/realtime-js` in the browser (next.config.ts → resolveAlias), so live
 * updates aren't part of the code every page waits for. The Supabase client hands over its address,
 * settings and sign-in token as usual; `load` fetches the real thing and passes them on.
 */
import type { RealtimeClient as Real } from "@supabase/realtime-js";

type Args = ConstructorParameters<typeof Real>;

export class RealtimeClient {
  private args: Args;
  private token: string | null = null;
  private real: Real | null = null;
  private loading: Promise<Real> | null = null;

  constructor(...args: Args) {
    this.args = args;
  }

  /** The real client. A failed download is tried again the next time it is asked for. */
  load(): Promise<Real> {
    this.loading ??= import("@supabase/realtime-js/dist/module/index.js").then(
      async (m) => {
        const real = new m.RealtimeClient(...this.args);
        this.real = real;
        await real.setAuth(this.token);
        return real;
      },
      (e) => {
        this.loading = null;
        throw e;
      },
    );
    return this.loading;
  }

  /** Called by the Supabase client whenever the sign-in token changes. */
  async setAuth(token: string | null = null): Promise<void> {
    this.token = token;
    await this.real?.setAuth(token);
  }
}
