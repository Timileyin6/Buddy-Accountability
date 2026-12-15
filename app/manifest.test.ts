import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("web app manifest", () => {
  const m = manifest();

  it("names the app Buddy and opens standalone at /", () => {
    expect(m.name).toBe("Buddy");
    expect(m.start_url).toBe("/");
    expect(m.display).toBe("standalone");
  });

  it("has the 192px and 512px icons phones need to install it", () => {
    const sizes = (m.icons ?? []).map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
  });
});
