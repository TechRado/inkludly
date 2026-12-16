import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("behält border-control neben border-input", () => {
    const out = cn("border-control border-input");
    expect(out).toContain("border-control");
    expect(out).toContain("border-input");
  });

  it("behält text-label neben einer Farbklasse", () => {
    const out = cn("text-label text-ink");
    expect(out).toContain("text-label");
    expect(out).toContain("text-ink");
  });

  it("behält semantische Schriftgrößen neben Farbe", () => {
    for (const size of ["text-h2", "text-body", "text-body-s", "text-caption", "text-display"]) {
      const out = cn(`${size} text-foreground`);
      expect(out).toContain(size);
      expect(out).toContain("text-foreground");
    }
  });

  it("lässt das Fehlerfeld rot und 2 px", () => {
    const out = cn(
      "border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule",
    );
    expect(out).toContain("border-control");
    expect(out).toContain("border-input");
    expect(out).toContain("aria-[invalid=true]:border-destructive");
    expect(out).toContain("aria-[invalid=true]:border-rule");
  });
});
