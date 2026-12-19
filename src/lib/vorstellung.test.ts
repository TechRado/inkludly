import { describe, expect, it } from "vitest";
import { validateBasics } from "./sitterProfileValidation";
import { VORSTELLUNG_MIN_ZEICHEN, vorstellungKurz } from "./vorstellung";

const basis = { fullName: "Anna B.", city: "Hilden", avatarUrl: "x.png" };

describe("Vorstellungstext", () => {
  it("ist Pflicht", () => {
    expect(validateBasics({ ...basis, bio: "  " }).errors.bio).toBeTruthy();
  });

  it("braucht die Mindestlänge", () => {
    expect(validateBasics({ ...basis, bio: "a".repeat(VORSTELLUNG_MIN_ZEICHEN - 1) }).errors.bio).toBeTruthy();
    expect(validateBasics({ ...basis, bio: "a".repeat(VORSTELLUNG_MIN_ZEICHEN) }).ok).toBe(true);
  });

  it("Kurzfassung kürzt am Wortende", () => {
    const lang = "Ich habe selbst einen Sohn mit Autismus. ".repeat(10);
    const kurz = vorstellungKurz(lang)!;
    expect(kurz.length).toBeLessThanOrEqual(142);
    expect(kurz.endsWith(" …")).toBe(true);
    expect(lang.startsWith(kurz.slice(0, -2))).toBe(true);
  });

  it("kurzer Text bleibt ganz, leer gibt null", () => {
    expect(vorstellungKurz("Ich mag Kinder.")).toBe("Ich mag Kinder.");
    expect(vorstellungKurz("   ")).toBeNull();
    expect(vorstellungKurz(null)).toBeNull();
  });
});
