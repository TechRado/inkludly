/**
 * Regelwerk Pflegebudget 2027 (Pflegeneuordnungsgesetz, PNOG).
 *
 * Primärquelle für alle Beträge: Bundesministerium für Gesundheit,
 * "Fragen und Antworten zum Pflegeneuordnungsgesetz (PNOG)", Stand 14.12.2026,
 * https://www.bundesgesundheitsministerium.de/service/gesetze-und-verordnungen/guv-21-lp/pnog
 * (abgerufen und gegengelesen am 17.12.2026).
 *
 * OFFEN: Der Bundestag hat das PNOG am 11.12.2026 beschlossen. Der Bundesrat berät am
 * 18.12.2026. Bis zum Bundesratsbeschluss und zur Verkündung gelten ALLE Werte hier als
 * vorläufig (status "preliminary"). Nach der Prüfung der endgültigen Fassung durch QK und
 * Alex wird status auf "final" gesetzt.
 *
 * Nichts davon ist für Nutzer sichtbar, solange das Flag calculatorRules2027Approved
 * in src/lib/featureFlags.ts false ist.
 */

export type RulesStatus = "preliminary" | "final";

export interface CareBudgetRules {
  year: 2027;
  status: RulesStatus;
  source: { label: string; url: string; asOf: string };
  entlastung: {
    perQuarter: number;
    quarters: 4;
    carryOver: false;
    /** Betrag je Quartal für Pflegegrad 1 im Besitzstand. */
    pg1PerQuarter: number;
    pg1GrandfatheringUntil: string;
  };
  ueberbrueckung: {
    perYear: number;
    verhinderungspflegeCap: Record<2 | 3 | 4 | 5, number>;
  };
}

export const RULES_2027: CareBudgetRules = {
  year: 2027,
  status: "preliminary", // OFFEN bis Bundesrat 18.12.2026 und Verkündung
  source: {
    label: "Bundesministerium für Gesundheit, FAQ zum Pflegeneuordnungsgesetz",
    url: "https://www.bundesgesundheitsministerium.de/service/gesetze-und-verordnungen/guv-21-lp/pnog",
    asOf: "2026-12-14",
  },
  entlastung: {
    // Quelle: BMG-FAQ PNOG, "bis zu 393 Euro je Kalendervierteljahr" ab 1.1.2027, Pflegegrade 2 bis 5.
    // OFFEN bis Bundesrat 18.12.2026.
    perQuarter: 393,
    quarters: 4,
    // Quelle: BMG-FAQ PNOG, Übertragung nicht verbrauchter Quartalsbeträge "künftig nicht vorgesehen".
    // OFFEN bis Bundesrat 18.12.2026.
    carryOver: false,
    // TODO(verify): Die BMG-FAQ nennt für Pflegegrad 1 im Besitzstand keine eigene Höhe.
    // Annahme: gleicher Betrag wie Pflegegrad 2 bis 5. Offene Frage F4 an Alex (Spec Rechner v1.3).
    pg1PerQuarter: 393,
    // Quelle: BMG-FAQ PNOG, wer 2026 Anspruch hatte, behält ihn in Pflegegrad 1 "bis zum 30. Juni 2028".
    // OFFEN bis Bundesrat 18.12.2026.
    pg1GrandfatheringUntil: "2028-06-30",
  },
  ueberbrueckung: {
    // Quelle: BMG-FAQ PNOG, Überbrückungsbetrag "bis zu 3.539 Euro je Kalenderjahr", Pflegegrade 2 bis 5.
    // OFFEN bis Bundesrat 18.12.2026.
    perYear: 3539,
    // Quelle: BMG-FAQ PNOG, Verhinderungspflege aus dem Überbrückungsbetrag "anteilig nach Pflegegraden
    // gestaffelt": PG 2 bis zu 1.100, PG 3 bis zu 1.650, PG 4 bis zu 2.375, PG 5 bis zu 3.000 Euro.
    // OFFEN bis Bundesrat 18.12.2026.
    verhinderungspflegeCap: { 2: 1100, 3: 1650, 4: 2375, 5: 3000 },
  },
};

/**
 * Nicht im Rechner verwendet, weil nicht belegt:
 * - Reste des Entlastungsbetrags aus 2026 bis 30.06.2027 nutzbar. Nur Sekundärquelle (DAK),
 *   in der BMG-FAQ nicht genannt. TODO(verify) im Gesetzestext.
 */
