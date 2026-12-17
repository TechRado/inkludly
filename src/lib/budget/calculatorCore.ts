/**
 * Rechner-Kern 2027: reine Funktion ohne React, Speicher oder Netz.
 * Spec: Projekt-Doc specs/startseite-rechner-v1.3.md, Abschnitt 4.4 und 5.1.
 * Entscheidung F2 = (a): "Für Betreuung nutzbar" = Rest Entlastungsbetrag im Jahr
 * + Rest Verhinderungspflege-Anteil. Der Rest des Überbrückungsbetrags ist "weitere Leistung".
 *
 * Nicht für Nutzer sichtbar, solange calculatorRules2027Approved false ist.
 * Eingaben enthalten außer dem Pflegegrad keine Gesundheitsdaten und gehen nie an einen Server.
 */
import { RULES_2027, type CareBudgetRules, type RulesStatus } from "./careBudgetRules2027";

export type CareLevel = 1 | 2 | 3 | 4 | 5;
export type Usage = "no" | "partial" | "yes" | "unknown";
export type Quarter = 1 | 2 | 3 | 4;

export interface CareBudgetInput {
  careLevel: CareLevel | "unknown";
  /** Nur bei careLevel 1: Hatte das Kind 2026 schon Anspruch? Fehlt = wie "unknown". */
  pg1Entlastung2026?: "yes" | "no" | "unknown";
  /** Entlastungsbetrag im laufenden Quartal schon genutzt? */
  entlastungUsed: Usage;
  /** Optional bei "partial" oder "unknown": Rest im laufenden Quartal, 0 bis Quartalsbetrag. */
  entlastungRemainingThisQuarter?: number;
  /** Verhinderungspflege dieses Jahr schon genutzt? */
  vpUsed: "no" | "yes" | "unknown";
  /** Optional bei "yes": dieses Jahr schon für Verhinderungspflege genutzter Betrag. */
  vpUsedAmount?: number;
  /** Laufendes Quartal. Standard 1. */
  currentQuarter?: Quarter;
  year: 2027;
}

export interface ResultLine {
  id: "entlastung" | "verhinderungspflege" | "ueberbrueckung-weitere";
  label: string;
  period: "quarter" | "year";
  max: number;
  remaining: number;
  note?: string;
}

export type ResultKind = "pg2to5" | "pg1-grandfathered" | "pg1-none" | "unknown-care-level";

export interface CareBudgetResult {
  kind: ResultKind;
  year: 2027;
  careLevel: CareLevel | "unknown";
  lines: ResultLine[];
  /** Hauptzahl. Bei unbekanntem Pflegegrad eine Spanne. */
  usableForCare: number | { min: number; max: number };
  rulesStatus: RulesStatus;
  source: { label: string; url: string; asOf: string };
  hints: string[];
}

export const HINTS = {
  noCarryOver: "Nicht genutzte Quartalsbeträge werden nicht übertragen.",
  entlastungAssumedFull: "Wir rechnen mit dem vollen Betrag in diesem Quartal.",
  vpAskInsurer: "Bitte bei eurer Pflegekasse nachfragen, wie viel schon genutzt ist.",
  vpAssumedFull: "Wir rechnen mit dem vollen Betrag. Zieht ab, was ihr schon genutzt habt.",
  pg1Grandfathered:
    "Mit Pflegegrad 1 gilt der Entlastungsbetrag im Besitzstand bis zum 30. Juni 2028. Einen Überbrückungsbetrag gibt es ab Pflegegrad 2.",
  pg1AskInsurer: "Ob euer Kind 2026 schon Anspruch hatte, steht im Bescheid. Bitte bei eurer Pflegekasse nachfragen.",
  pg1None:
    "Mit Pflegegrad 1, der ab 2027 neu festgestellt wird, gibt es keinen Entlastungsbetrag und keinen Überbrückungsbetrag.",
  unknownCareLevel: "Die Höhe hängt vom Pflegegrad ab.",
} as const;

const isValidAmount = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;

const isQuarter = (value: unknown): value is Quarter => value === 1 || value === 2 || value === 3 || value === 4;

/** Rest Entlastungsbetrag im Jahr: Rest im laufenden Quartal plus volle Folgequartale. */
function entlastungYear(input: CareBudgetInput, perQuarter: number, rules: CareBudgetRules, hints: string[]) {
  const quarter = isQuarter(input.currentQuarter) ? input.currentQuarter : 1;
  const following = rules.entlastung.quarters - quarter;
  let thisQuarter = perQuarter;

  if (input.entlastungUsed === "yes") {
    thisQuarter = 0;
  } else if (input.entlastungUsed === "partial" || input.entlastungUsed === "unknown") {
    if (isValidAmount(input.entlastungRemainingThisQuarter, perQuarter)) {
      thisQuarter = Math.round(input.entlastungRemainingThisQuarter);
    } else {
      hints.push(HINTS.entlastungAssumedFull);
    }
  }

  hints.push(HINTS.noCarryOver);
  return {
    max: perQuarter * rules.entlastung.quarters,
    remaining: thisQuarter + following * perQuarter,
  };
}

/** Bereits genutzter Betrag der Verhinderungspflege, ungültige Eingaben zählen als 0. */
function vpUsedAmount(input: CareBudgetInput, rules: CareBudgetRules, hints: string[]): number {
  if (input.vpUsed === "unknown") {
    hints.push(HINTS.vpAskInsurer);
    return 0;
  }
  if (input.vpUsed === "yes") {
    if (isValidAmount(input.vpUsedAmount, rules.ueberbrueckung.perYear)) {
      return Math.round(input.vpUsedAmount);
    }
    hints.push(HINTS.vpAssumedFull);
  }
  return 0;
}

function baseResult(kind: ResultKind, input: CareBudgetInput, rules: CareBudgetRules) {
  return {
    kind,
    year: rules.year,
    careLevel: input.careLevel,
    rulesStatus: rules.status,
    source: rules.source,
  };
}

export function calculateCareBudget(input: CareBudgetInput, rules: CareBudgetRules = RULES_2027): CareBudgetResult {
  const hints: string[] = [];
  const level = input.careLevel;

  if (level === 1) {
    const had2026 = input.pg1Entlastung2026 ?? "unknown";
    if (had2026 === "no") {
      return { ...baseResult("pg1-none", input, rules), lines: [], usableForCare: 0, hints: [HINTS.pg1None] };
    }
    if (had2026 === "unknown") hints.push(HINTS.pg1AskInsurer);
    const entlastung = entlastungYear(input, rules.entlastung.pg1PerQuarter, rules, hints);
    hints.unshift(HINTS.pg1Grandfathered);
    return {
      ...baseResult("pg1-grandfathered", input, rules),
      lines: [
        {
          id: "entlastung",
          label: "Entlastungsbetrag",
          period: "year",
          max: entlastung.max,
          remaining: entlastung.remaining,
          note: "Besitzstand bis 30. Juni 2028",
        },
      ],
      usableForCare: entlastung.remaining,
      hints,
    };
  }

  const entlastung = entlastungYear(input, rules.entlastung.perQuarter, rules, hints);
  const used = vpUsedAmount(input, rules, hints);
  const entlastungLine: ResultLine = {
    id: "entlastung",
    label: "Entlastungsbetrag",
    period: "year",
    max: entlastung.max,
    remaining: entlastung.remaining,
  };

  if (level === 2 || level === 3 || level === 4 || level === 5) {
    const cap = rules.ueberbrueckung.verhinderungspflegeCap[level];
    const vpRemaining = Math.max(cap - used, 0);
    const ueberbrueckungRemaining = Math.max(rules.ueberbrueckung.perYear - used, 0);
    const weitere = Math.max(ueberbrueckungRemaining - vpRemaining, 0);
    return {
      ...baseResult("pg2to5", input, rules),
      lines: [
        entlastungLine,
        { id: "verhinderungspflege", label: "Verhinderungspflege", period: "year", max: cap, remaining: vpRemaining },
        {
          id: "ueberbrueckung-weitere",
          label: "Weitere Leistung aus dem Überbrückungsbetrag",
          period: "year",
          max: rules.ueberbrueckung.perYear - cap,
          remaining: weitere,
        },
      ],
      usableForCare: entlastung.remaining + vpRemaining,
      hints,
    };
  }

  // "Weiß ich nicht": Spanne von Pflegegrad 2 bis 5, kein stiller Rückfall auf Pflegegrad 2.
  const caps = Object.values(rules.ueberbrueckung.verhinderungspflegeCap);
  const minVp = Math.max(Math.min(...caps) - used, 0);
  const maxVp = Math.max(Math.max(...caps) - used, 0);
  hints.unshift(HINTS.unknownCareLevel);
  return {
    ...baseResult("unknown-care-level", input, rules),
    lines: [entlastungLine],
    usableForCare: { min: entlastung.remaining + minVp, max: entlastung.remaining + maxVp },
    hints,
  };
}
