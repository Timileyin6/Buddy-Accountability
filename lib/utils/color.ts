/**
 * Category colours and their tints.
 * A tint is the category colour plus a two-digit alpha suffix. Each design uses a specific
 * suffix (see DESIGN_SPEC → Task colours), so the suffix is named after where it is used.
 */
export const TINT = {
  block: "22", // task blocks, AI proposal rows, colour preview
  card: "1A", // Now card, Task details header, timer pill
  partnerRow: "1C", // partner task rows
  chip: "1F", // Quick start chips, suggestion icons
  avatar: "2E", // avatars, notification icons
  emptyBar: "33", // empty Home bars
  desktopSuggestion: "14", // desktop suggestion cards
} as const;

export type TintKind = keyof typeof TINT;

/** "#4F7CFF" + "block" → "#4F7CFF22" */
export function tint(hex: string, kind: TintKind): string {
  return `${hex}${TINT[kind]}`;
}

/** The 12 colours users can pick for a category, in the order the designs show them. */
export const PALETTE = [
  { name: "Blue", hex: "#4F7CFF" },
  { name: "Teal", hex: "#2BB3C0" },
  { name: "Green", hex: "#22B07D" },
  { name: "Lime", hex: "#8BC34A" },
  { name: "Yellow", hex: "#E0A100" },
  { name: "Orange", hex: "#FF8A3D" },
  { name: "Pink", hex: "#FF5C7A" },
  { name: "Magenta", hex: "#E84393" },
  { name: "Purple", hex: "#A66CFF" },
  { name: "Indigo", hex: "#6C5CE7" },
  { name: "Brown", hex: "#8D6E63" },
  { name: "Grey", hex: "#5F6368" },
] as const;

/** The six categories every new account starts with. */
export const DEFAULT_CATEGORIES = [
  { name: "Research", color: "#4F7CFF" },
  { name: "Classes", color: "#FF8A3D" },
  { name: "Study", color: "#E0A100" },
  { name: "Health", color: "#22B07D" },
  { name: "Work", color: "#A66CFF" },
  { name: "Personal", color: "#FF5C7A" },
] as const;

/** Name of a palette colour, for screen readers ("Colour Blue"). Falls back to the hex value. */
export function colorName(hex: string): string {
  const found = PALETTE.find((p) => p.hex.toLowerCase() === hex.toLowerCase());
  return found ? found.name : hex;
}
