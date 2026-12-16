import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Eigene Tokens aus tailwind.config.ts (Abschnitt 9.2), die tailwind-merge sonst
// falsch zuordnet oder nicht kennt.
const BORDER_WIDTHS = ["control", "rule"];                       // borderWidth
const FONT_SIZES = [                                            // fontSize (semantische Stufen)
  "display", "h1", "h2", "h3", "h4", "body-l", "body", "body-s", "label", "caption",
];
const RADII = ["card", "pill", "chip", "item"];                  // borderRadius (deprecated Bestand)
const SPACING = ["gutter", "section", "header", "bottom-nav"];   // spacing
const ROUNDED_SIDES = ["s", "e", "t", "r", "b", "l", "ss", "se", "ee", "es", "tl", "tr", "br", "bl"];
const SPACING_GROUPS = [
  "p", "px", "py", "pt", "pr", "pb", "pl", "ps", "pe",
  "m", "mx", "my", "mt", "mr", "mb", "ml", "ms", "me",
  "gap", "gap-x", "gap-y", "space-x", "space-y",
  "w", "h", "size", "min-w", "min-h", "max-w", "max-h",
  "inset", "inset-x", "inset-y", "top", "right", "bottom", "left", "start", "end", "basis",
];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // Rahmenbreiten: sonst als Rahmenfarbe gelesen → Rand verschwindet
      "border-w": [{ border: BORDER_WIDTHS }],
      "border-w-x": [{ "border-x": BORDER_WIDTHS }],
      "border-w-y": [{ "border-y": BORDER_WIDTHS }],
      "border-w-t": [{ "border-t": BORDER_WIDTHS }],
      "border-w-r": [{ "border-r": BORDER_WIDTHS }],
      "border-w-b": [{ "border-b": BORDER_WIDTHS }],
      "border-w-l": [{ "border-l": BORDER_WIDTHS }],
      "border-w-s": [{ "border-s": BORDER_WIDTHS }],
      "border-w-e": [{ "border-e": BORDER_WIDTHS }],
      // Schriftgrößen: sonst als Textfarbe gelesen → Größe verschwindet
      "font-size": [{ text: FONT_SIZES }],
      // Nicht erkannte eigene Tokens: Überschreiben funktioniert wieder
      rounded: [{ rounded: RADII }],
      ...Object.fromEntries(ROUNDED_SIDES.map((s) => [`rounded-${s}`, [{ [`rounded-${s}`]: RADII }]])),
      shadow: [{ shadow: ["popover"] }],
      duration: [{ duration: ["instant", "fast", "base", "reveal"] }],
      ease: [{ ease: ["standard"] }], // ease-in / ease-out kennt tailwind-merge schon
      z: [{ z: ["header", "bottom-nav", "overlay", "modal", "popover", "toast", "skip"] }],
      animate: [{ animate: ["pop-in"] }],
      ...Object.fromEntries(SPACING_GROUPS.map((g) => [g, [{ [g]: SPACING }]])),
      "max-w": [{ "max-w": [...SPACING, "layout", "measure"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
