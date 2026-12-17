import { describe, expect, it } from "vitest";
import { hatHaken, KEIN_NACHWEIS, nachweisHakenFromRow } from "./nachweisHaken";
import { verificationRankingPoints } from "./fuehrungszeugnisSighting";
import {
  HAKEN_ARIA,
  HAKEN_ERKLAERUNG,
  HAKEN_TITEL,
  NACHWEIS_SYMBOL_LABELS,
  nachweisSymbolLabel,
} from "./verificationCopy";

describe("Haken (#79)", () => {
  it("nur mit Ausweis, Führungszeugnis und Praxis", () => {
    const alle = { ausweisViewedAt: "2026-12-05", fuehrungszeugnisViewedAt: "2026-12-01", praxisViewedAt: "2026-12-08" };
    expect(hatHaken(alle)).toBe(true);
    expect(hatHaken({ ...alle, ausweisViewedAt: null })).toBe(false);
    expect(hatHaken({ ...alle, fuehrungszeugnisViewedAt: null })).toBe(false);
    expect(hatHaken({ ...alle, praxisViewedAt: null })).toBe(false);
  });

  it("zeigt keinen Haken, wenn die Datenbank ja sagt, aber ein Datum fehlt", () => {
    expect(
      nachweisHakenFromRow({ haken: true, ausweis_viewed_at: null, fuehrungszeugnis_viewed_at: "2026-12-01", praxis_viewed_at: "2026-12-01" }).haken,
    ).toBe(false);
    expect(nachweisHakenFromRow(null)).toEqual(KEIN_NACHWEIS);
  });

  it("zeigt keinen Haken, wenn die Datenbank nein sagt", () => {
    expect(
      nachweisHakenFromRow({ haken: false, ausweis_viewed_at: "2026-12-01", fuehrungszeugnis_viewed_at: "2026-12-01", praxis_viewed_at: "2026-12-01" }).haken,
    ).toBe(false);
  });

  it("nur Führungszeugnis: Symbol mit 'eingesehen am'", () => {
    const n = nachweisHakenFromRow({ haken: false, fuehrungszeugnis_viewed_at: "2026-12-01" });
    expect(n.haken).toBe(false);
    expect(nachweisSymbolLabel("fuehrungszeugnis", n.fuehrungszeugnisViewedAt)).toBe(
      "Führungszeugnis eingesehen am 01.12.2026",
    );
  });

  it("der Haken zählt nicht zusätzlich im Ranking", () => {
    const ohne = { fuehrungszeugnis_current: true };
    const mit = { fuehrungszeugnis_current: true, nachweis_haken: { ...KEIN_NACHWEIS, haken: true } };
    expect(verificationRankingPoints(mit)).toBe(verificationRankingPoints(ohne));
  });
});

describe("Texte zum Haken", () => {
  it("Erklärung wörtlich aus #79", () => {
    expect(HAKEN_ERKLAERUNG).toBe(
      "Der Haken bedeutet: Wir haben den Ausweis, das erweiterte Führungszeugnis und einen Nachweis über Berufserfahrung gesehen. Die Dokumente haben wir danach gelöscht. Wir können Fälschungen nicht ausschließen und geben keine Garantie für die Person. Lernt euch vor dem ersten Einsatz immer persönlich kennen.",
    );
  });

  it("kein 'verifiziert' und kein 'geprüft' in den neuen Texten, auch nicht im Aria-Label", () => {
    const texte = [
      HAKEN_ERKLAERUNG,
      HAKEN_TITEL,
      HAKEN_ARIA,
      ...Object.values(NACHWEIS_SYMBOL_LABELS),
      ...(["ausweis", "fuehrungszeugnis", "praxis"] as const).flatMap((k) => [
        nachweisSymbolLabel(k, "2026-12-01"),
        nachweisSymbolLabel(k, null),
      ]),
    ];
    for (const text of texte) {
      expect(text).not.toMatch(/verifiz|verified|geprüft|geprueft|überprüft/i);
    }
  });
});
