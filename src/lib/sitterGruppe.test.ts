import { describe, expect, it } from "vitest";
import {
  fachkraftBadgeLabel,
  passtZuGruppe,
  sitterGruppe,
  SITTER_GRUPPE_FILTER_DEFAULT,
  SITTER_GRUPPE_FILTER_HINT,
  SITTER_GRUPPE_FILTER_OPTIONS,
} from "./sitterGruppe";
import { INITIAL_FILTERS } from "@/components/SitterSearchFilters";

describe("sitterGruppe", () => {
  it("ohne eingesehenen Abschluss: Privatperson", () => {
    expect(sitterGruppe([])).toEqual({ gruppe: "privat", ausbildungViewedAt: null });
    expect(sitterGruppe(undefined).gruppe).toBe("privat");
  });

  it("eingesehener, abgeschlossener Fachabschluss: Fachkraft mit Datum", () => {
    expect(
      sitterGruppe([{ abschluss: "heilerziehungspflege", abschluss_status: "abgeschlossen", viewed_at: "2026-12-10" }]),
    ).toEqual({ gruppe: "fachkraft", ausbildungViewedAt: "2026-12-10" });
  });

  it("laufende Ausbildung zählt noch nicht", () => {
    expect(sitterGruppe([{ abschluss: "erzieher", abschluss_status: "laufend", viewed_at: "2026-12-10" }]).gruppe).toBe(
      "privat",
    );
  });

  it("Abschluss außerhalb der Liste zählt nicht", () => {
    expect(
      sitterGruppe([{ abschluss: "sonstiges", abschluss_status: "abgeschlossen", viewed_at: "2026-12-10" }]).gruppe,
    ).toBe("privat");
  });

  it("nimmt das späteste Datum", () => {
    const info = sitterGruppe([
      { abschluss: "erzieher", abschluss_status: "abgeschlossen", viewed_at: "2026-11-01" },
      { abschluss: "pflegefachkraft", abschluss_status: "abgeschlossen", viewed_at: "2026-12-01" },
    ]);
    expect(info.ausbildungViewedAt).toBe("2026-12-01");
  });
});

describe("passtZuGruppe", () => {
  it("Standard zeigt beide Gruppen", () => {
    expect(SITTER_GRUPPE_FILTER_DEFAULT).toBe("beide");
    expect(INITIAL_FILTERS.gruppe).toBe("beide");
    expect(passtZuGruppe("fachkraft", "beide")).toBe(true);
    expect(passtZuGruppe("privat", "beide")).toBe(true);
  });

  it("filtert nach Gruppe", () => {
    expect(passtZuGruppe("fachkraft", "fachkraft")).toBe(true);
    expect(passtZuGruppe("privat", "fachkraft")).toBe(false);
    expect(passtZuGruppe("privat", "privat")).toBe(true);
    expect(passtZuGruppe("fachkraft", "privat")).toBe(false);
  });

  it("unbekannt zählt nie als Fachkraft", () => {
    expect(passtZuGruppe(undefined, "fachkraft")).toBe(false);
    expect(passtZuGruppe(null, "privat")).toBe(true);
  });
});

describe("Texte", () => {
  it("Badge sagt eingesehen, nie geprüft oder verifiziert", () => {
    expect(fachkraftBadgeLabel("2026-12-10")).toBe("Fachkraft, Abschluss eingesehen am 10.12.2026");
    expect(fachkraftBadgeLabel(null)).toBe("Fachkraft, Abschluss eingesehen");
    const alle = [
      fachkraftBadgeLabel("2026-12-10"),
      SITTER_GRUPPE_FILTER_HINT,
      ...SITTER_GRUPPE_FILTER_OPTIONS.map((o) => o.label),
    ].join(" ");
    expect(alle).not.toMatch(/geprüft|verifiziert|zertifiziert|%/i);
  });
});
