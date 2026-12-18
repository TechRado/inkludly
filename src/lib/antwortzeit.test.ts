import { describe, expect, it } from "vitest";
import { antwortzeitText } from "./antwortzeit";

describe("antwortzeitText", () => {
  it("nichts ohne Wert", () => {
    expect(antwortzeitText(null)).toBeNull();
    expect(antwortzeitText(undefined)).toBeNull();
    expect(antwortzeitText(Number.POSITIVE_INFINITY)).toBeNull();
    expect(antwortzeitText(-1)).toBeNull();
  });

  it("Stunden und Tage, aufgerundet, ohne Prozent", () => {
    expect(antwortzeitText(0.4)).toBe("Antwortet meist innerhalb einer Stunde");
    expect(antwortzeitText(2.2)).toBe("Antwortet meist innerhalb von 3 Stunden");
    expect(antwortzeitText(24)).toBe("Antwortet meist innerhalb eines Tages");
    expect(antwortzeitText(50)).toBe("Antwortet meist innerhalb von 3 Tagen");
    expect(antwortzeitText(5)).not.toMatch(/%/);
  });
});
