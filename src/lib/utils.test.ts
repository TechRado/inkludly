import { twMerge as defaultTwMerge } from "tailwind-merge";
import { describe, expect, it } from "vitest";
import { cn } from "./utils";

const cases: Array<[string, string]> = [
  ["border-control border-ink", "border-control border-ink"],
  ["border-rule border-foreground", "border-rule border-foreground"],
  [
    "border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule",
    "border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule",
  ],
  ["border-control border-2", "border-2"],
  ["border-x-control border-x-ink", "border-x-control border-x-ink"],
  ["text-body text-foreground", "text-body text-foreground"],
  ["text-label text-muted-foreground", "text-label text-muted-foreground"],
  ["text-body text-h2", "text-h2"],
  ["text-h2 text-body", "text-body"],
  ["text-link text-body", "text-link text-body"],
  ["rounded-card rounded-md", "rounded-md"],
  ["shadow-popover shadow-none", "shadow-none"],
  ["duration-fast duration-200", "duration-200"],
  ["ease-standard ease-out", "ease-out"],
  ["z-popover z-50", "z-50"],
  ["p-gutter p-4", "p-4"],
  ["max-w-layout max-w-2xl", "max-w-2xl"],
];

describe("cn", () => {
  it.each(cases)("%s", (input, want) => {
    expect(cn(input)).toBe(want);
  });

  it("ohne Erweiterung gehen Rand und Größe verloren", () => {
    expect(defaultTwMerge("border-control border-ink")).toBe("border-ink");
    expect(defaultTwMerge("text-body text-foreground")).toBe("text-foreground");
  });
});
