import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES, PALETTE, colorName, tint } from "./color";

describe("tint", () => {
  it("adds the alpha suffix each design uses", () => {
    expect(tint("#4F7CFF", "block")).toBe("#4F7CFF22");
    expect(tint("#4F7CFF", "card")).toBe("#4F7CFF1A");
    expect(tint("#22B07D", "avatar")).toBe("#22B07D2E");
    expect(tint("#FF8A3D", "chip")).toBe("#FF8A3D1F");
  });
});

describe("palette", () => {
  it("has the 12 colours from the spec", () => {
    expect(PALETTE.map((p) => p.hex)).toEqual([
      "#4F7CFF", "#2BB3C0", "#22B07D", "#8BC34A", "#E0A100", "#FF8A3D",
      "#FF5C7A", "#E84393", "#A66CFF", "#6C5CE7", "#8D6E63", "#5F6368",
    ]);
  });

  it("every default category colour is in the palette", () => {
    for (const c of DEFAULT_CATEGORIES) {
      expect(PALETTE.some((p) => p.hex === c.color)).toBe(true);
    }
  });

  it("names colours for screen readers", () => {
    expect(colorName("#4f7cff")).toBe("Blue");
    expect(colorName("#123456")).toBe("#123456");
  });
});
