// Pflegebudgets 2026 für Pflegegrade 2-5.
// Quelle: BMG, Leistungsansprüche 2026, Stand 11.12.2025
// https://www.bundesgesundheitsministerium.de/fileadmin/Dateien/3_Downloads/P/Pflegeversicherung_Leistungsbeitraege/Uebersicht_Leistungsbetraege_2026_VA.pdf
// Entlastungsbetrag: § 45b SGB XI, bis zu 131 Euro monatlich, Erstattung gegen Beleg.
// Hinweis: Dies ist eine unverbindliche Simulation. Die finale Prüfung obliegt
// der jeweiligen Pflegekasse. inkludly bietet keine Rechtsberatung.

export type Pflegegrad = 2 | 3 | 4 | 5;

export interface CareBudget {
  pflegegeld: number;
  sachleistung: number;
  maxUmwandlung: number;
}

export const CARE_BUDGETS_2026: Record<Pflegegrad, CareBudget> = {
  2: { pflegegeld: 347, sachleistung: 796, maxUmwandlung: 318.4 },
  3: { pflegegeld: 599, sachleistung: 1497, maxUmwandlung: 598.8 },
  4: { pflegegeld: 800, sachleistung: 1859, maxUmwandlung: 743.6 },
  5: { pflegegeld: 990, sachleistung: 2299, maxUmwandlung: 919.6 },
};

// Mindest-Schwelle für "Budget optimiert" Badge.
// Entlastungsbetrag (1.572 €/Jahr) + gemeinsamer Jahresbetrag § 42a SGB XI (3.539 €).
export const OPTIMIZED_THRESHOLD: Record<Pflegegrad, number> = {
  2: 5111,
  3: 5111,
  4: 5111,
  5: 5111,
};

export const ENTLASTUNGSBETRAG_MONTHLY = 131;

// § 42a SGB XI – Gemeinsamer Jahresbetrag (gültig ab 01.07.2025)
// Verhinderungspflege und Kurzzeitpflege sind zu EINEM flexiblen
// Topf zusammengeführt. Kein Transfer mehr nötig.
export const GEMEINSAMER_JAHRESBETRAG = 3539;

// Alias auf den gemeinsamen Jahresbetrag (§ 42a SGB XI, ab 01.07.2025)
export const VP_MAX_YEARLY = GEMEINSAMER_JAHRESBETRAG;

export interface WizardAnswers {
  care_level: Pflegegrad;
  uses_entlastungsbetrag: "yes" | "partially" | "no";
  plans_verhinderungspflege: boolean;
  
  works_under_30h: boolean;
}

export interface BudgetBreakdown {
  entlastung: number;
  vp: number;
  vpSpent: number;
  vpRemaining: number;
  umwandlung: number;
  rente: number; // 1 = Anspruch vorhanden, 0 = kein Anspruch
  total: number;
  pflegegeldMonthly: number;
  pflegegeldFullMonthly: number;
  sachleistungUsedMonthly: number;
  sachleistungRemainingMonthly: number;
  combinationActive: boolean;
  noBoosterRoom: boolean;
  optimizedThreshold: number;
}

export function calculateBudget(
  a: Partial<WizardAnswers>,
  externalSpent: number = 0,
): BudgetBreakdown {
  const pg = (a.care_level ?? 2) as Pflegegrad;
  const budget = CARE_BUDGETS_2026[pg] ?? CARE_BUDGETS_2026[2];

  // Entlastungsbetrag: ungenutztes Potenzial
  let entlastung = 0;
  if (a.uses_entlastungsbetrag === "no") entlastung = ENTLASTUNGSBETRAG_MONTHLY * 12;
  else if (a.uses_entlastungsbetrag === "partially") entlastung = (ENTLASTUNGSBETRAG_MONTHLY * 12) / 2;

  // § 42a SGB XI: Ein gemeinsamer Jahresbetrag für VP + KZP
  // Wenn bereits teilweise genutzt: konservative 50%-Schätzung
  const vp = a.plans_verhinderungspflege === true
    ? Math.round(GEMEINSAMER_JAHRESBETRAG * 0.5)
    : GEMEINSAMER_JAHRESBETRAG;

  // Externe Ausgaben (z. B. bereits abgerechnete Buchungen) reduzieren das verfügbare VP-Budget
  const vpSpent = Math.max(0, externalSpent);
  const vpRemaining = Math.max(0, vp - vpSpent);

  // inkludly ist eine Babysitter-Plattform — keine Pflegedienst-Logik mehr.
  // § 45a-Umwandlung und Kombinationsleistung werden nicht mehr berücksichtigt.
  const umwandlung = 0;
  const pflegegeldMonthly = budget.pflegegeld;
  const sachleistungUsedMonthly = 0;
  const sachleistungRemainingMonthly = budget.sachleistung;

  // Rente: 1 = Anspruch vorhanden (kein Euro-Betrag!)
  const rente = a.works_under_30h ? 1 : 0;

  const total = entlastung + vpRemaining;

  return {
    entlastung,
    vp,
    vpSpent,
    vpRemaining,
    umwandlung,
    rente,
    total,
    pflegegeldMonthly,
    pflegegeldFullMonthly: budget.pflegegeld,
    sachleistungUsedMonthly,
    sachleistungRemainingMonthly,
    combinationActive: false,
    noBoosterRoom: false,
    optimizedThreshold: OPTIMIZED_THRESHOLD[pg],
  };
}

export function formatEuro(value: number): string {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(value);
}
