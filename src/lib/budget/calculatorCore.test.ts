import { describe, expect, it } from "vitest";
import { calculateCareBudget, HINTS, type CareBudgetInput } from "./calculatorCore";
import { RULES_2027 } from "./careBudgetRules2027";
import { FEATURE_FLAGS } from "@/lib/featureFlags";

const base: CareBudgetInput = { careLevel: 3, entlastungUsed: "no", vpUsed: "no", year: 2027 };
const calc = (patch: Partial<CareBudgetInput>) => calculateCareBudget({ ...base, ...patch });
const line = (r: ReturnType<typeof calc>, id: string) => r.lines.find((l) => l.id === id);

describe("Regelwerk 2027", () => {
  it("bleibt vorläufig und das Flag bleibt aus", () => {
    expect(RULES_2027.status).toBe("preliminary");
    expect(FEATURE_FLAGS.calculatorRules2027Approved).toBe(false);
  });

  it("nennt die BMG-Quelle mit Stand", () => {
    expect(RULES_2027.source.url).toContain("bundesgesundheitsministerium.de");
    expect(RULES_2027.source.asOf).toBe("2026-12-14");
  });
});

describe("Pflegegrad 2 bis 5, nichts genutzt (Spec 4.4, korrigiert)", () => {
  it.each([
    [2, 2672, 2439],
    [3, 3222, 1889],
    [4, 3947, 1164],
    // Spec-Tabelle nannte 5.111. Richtig ist 1.572 + 3.000 (VP-Deckel PG 5) = 4.572.
    [5, 4572, 539],
  ] as const)("Pflegegrad %i: %i nutzbar, %i weitere Leistung", (pg, usable, weitere) => {
    const r = calc({ careLevel: pg });
    expect(r.kind).toBe("pg2to5");
    expect(r.usableForCare).toBe(usable);
    expect(line(r, "entlastung")?.remaining).toBe(1572);
    expect(line(r, "ueberbrueckung-weitere")?.remaining).toBe(weitere);
    expect(r.hints).toContain(HINTS.noCarryOver);
  });
});

describe("Entlastungsbetrag schon genutzt", () => {
  it("ja im ersten Quartal: 393 × 3 + 1.650 = 2.829 bei Pflegegrad 3", () => {
    expect(calc({ entlastungUsed: "yes" }).usableForCare).toBe(2829);
  });

  it("ja im dritten Quartal: nur noch das vierte Quartal", () => {
    expect(line(calc({ entlastungUsed: "yes", currentQuarter: 3 }), "entlastung")?.remaining).toBe(393);
  });

  it("nein im vierten Quartal: frühere Quartale verfallen", () => {
    expect(line(calc({ currentQuarter: 4 }), "entlastung")?.remaining).toBe(393);
  });

  it("teilweise mit Restbetrag", () => {
    expect(line(calc({ entlastungUsed: "partial", entlastungRemainingThisQuarter: 100 }), "entlastung")?.remaining).toBe(
      100 + 3 * 393,
    );
  });

  it("teilweise ohne Betrag: voller Betrag mit Hinweis", () => {
    const r = calc({ entlastungUsed: "partial" });
    expect(line(r, "entlastung")?.remaining).toBe(1572);
    expect(r.hints).toContain(HINTS.entlastungAssumedFull);
  });

  it.each([-1, 394, Number.NaN, Number.POSITIVE_INFINITY])("ungültiger Restbetrag %s wird ignoriert", (value) => {
    const r = calc({ entlastungUsed: "unknown", entlastungRemainingThisQuarter: value });
    expect(line(r, "entlastung")?.remaining).toBe(1572);
    expect(r.hints).toContain(HINTS.entlastungAssumedFull);
  });

  it("ungültiges Quartal zählt als erstes Quartal", () => {
    expect(line(calc({ currentQuarter: 7 as never }), "entlastung")?.remaining).toBe(1572);
  });
});

describe("Verhinderungspflege schon genutzt", () => {
  it("ja mit Betrag: Rest vom Deckel", () => {
    const r = calc({ vpUsed: "yes", vpUsedAmount: 650 });
    expect(line(r, "verhinderungspflege")?.remaining).toBe(1000);
    expect(r.usableForCare).toBe(1572 + 1000);
    expect(line(r, "ueberbrueckung-weitere")?.remaining).toBe(1889);
  });

  it("ja über dem Deckel: Verhinderungspflege 0, Rest Überbrückung", () => {
    const r = calc({ vpUsed: "yes", vpUsedAmount: 2000 });
    expect(line(r, "verhinderungspflege")?.remaining).toBe(0);
    expect(line(r, "ueberbrueckung-weitere")?.remaining).toBe(1539);
  });

  it("ja ohne Betrag: voller Betrag mit Hinweis", () => {
    const r = calc({ vpUsed: "yes" });
    expect(r.usableForCare).toBe(3222);
    expect(r.hints).toContain(HINTS.vpAssumedFull);
  });

  it("weiß nicht: voller Betrag mit Hinweis auf die Pflegekasse", () => {
    const r = calc({ vpUsed: "unknown" });
    expect(r.usableForCare).toBe(3222);
    expect(r.hints).toContain(HINTS.vpAskInsurer);
  });

  it.each([-5, 3540, Number.NaN])("ungültiger Betrag %s wird ignoriert", (value) => {
    expect(calc({ vpUsed: "yes", vpUsedAmount: value }).usableForCare).toBe(3222);
  });
});

describe("Pflegegrad 1", () => {
  it("mit Anspruch 2026: nur Entlastungsbetrag im Besitzstand", () => {
    const r = calc({ careLevel: 1, pg1Entlastung2026: "yes" });
    expect(r.kind).toBe("pg1-grandfathered");
    expect(r.usableForCare).toBe(1572);
    expect(r.lines.map((l) => l.id)).toEqual(["entlastung"]);
    expect(r.hints[0]).toBe(HINTS.pg1Grandfathered);
  });

  it("weiß nicht: wie mit Anspruch, mit Hinweis", () => {
    const r = calc({ careLevel: 1, pg1Entlastung2026: "unknown" });
    expect(r.kind).toBe("pg1-grandfathered");
    expect(r.hints).toContain(HINTS.pg1AskInsurer);
  });

  it("Nachfrage fehlt: wie weiß nicht", () => {
    expect(calc({ careLevel: 1 }).kind).toBe("pg1-grandfathered");
  });

  it("ohne Anspruch 2026: nichts", () => {
    const r = calc({ careLevel: 1, pg1Entlastung2026: "no" });
    expect(r.kind).toBe("pg1-none");
    expect(r.usableForCare).toBe(0);
    expect(r.lines).toEqual([]);
  });

  it("genutzte Verhinderungspflege ändert nichts", () => {
    expect(calc({ careLevel: 1, pg1Entlastung2026: "yes", vpUsed: "yes", vpUsedAmount: 500 }).usableForCare).toBe(1572);
  });
});

describe("Pflegegrad weiß ich nicht", () => {
  it("Spanne von Pflegegrad 2 bis 5", () => {
    const r = calc({ careLevel: "unknown" });
    expect(r.kind).toBe("unknown-care-level");
    expect(r.usableForCare).toEqual({ min: 2672, max: 4572 });
    expect(r.hints[0]).toBe(HINTS.unknownCareLevel);
  });

  it("kein stiller Rückfall auf Pflegegrad 2", () => {
    expect(calc({ careLevel: "unknown" }).usableForCare).not.toBe(2672);
  });

  it.each([0, 6, "3" as never])("falscher Pflegegrad %s zählt als unbekannt", (value) => {
    expect(calc({ careLevel: value as never }).kind).toBe("unknown-care-level");
  });
});

describe("Ergebnis", () => {
  it("ist als JSON serialisierbar und enthält die Quelle", () => {
    const r = calc({});
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
    expect(r.rulesStatus).toBe("preliminary");
    expect(r.source).toEqual(RULES_2027.source);
  });
});
