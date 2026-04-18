// Pflegebudgets 2026 für Pflegegrade 2-5
// Quelle: Pflegeversicherung SGB XI
// Hinweis: Dies ist eine unverbindliche Simulation. Die finale Prüfung obliegt
// der jeweiligen Pflegekasse. inkludly bietet keine Rechtsberatung.

export type Pflegegrad = 2 | 3 | 4 | 5;

export interface CareBudget {
  pflegegeld: number;          // monatlich (Cash)
  sachleistung: number;        // monatlich (Service)
  maxUmwandlung: number;       // 40% der Sachleistung (umwandelbar in Entlastung)
}

export const CARE_BUDGETS_2026: Record<Pflegegrad, CareBudget> = {
  2: { pflegegeld: 332, sachleistung: 761, maxUmwandlung: 304.4 },
  3: { pflegegeld: 573, sachleistung: 1432, maxUmwandlung: 572.8 },
  4: { pflegegeld: 765, sachleistung: 1778, maxUmwandlung: 711.2 },
  5: { pflegegeld: 947, sachleistung: 2205, maxUmwandlung: 882.0 },
};

// Mindest-Schwelle für "Budget optimiert" Badge – pflegegradabhängig
// Logik: Entlastungsbetrag (1.500€) + Verhinderungspflege-Vollausschöpfung (2.499€)
// + anteiliger Pflegedienst-Booster (40% Sachleistung) als realistisches Ziel.
// Höhere Pflegegrade haben größere Sachleistungstöpfe → ambitioniertere Schwelle.
export const OPTIMIZED_THRESHOLD: Record<Pflegegrad, number> = {
  2: 3354,   // 1.500 + 1.854 (Basis-VP, kleiner Sachleistungstopf 761€/Mo)
  3: 4500,   // 1.500 + 2.499 (volle VP) + ~500 Booster-Anteil (1.432€/Mo Topf)
  4: 5500,   // 1.500 + 2.499 + ~1.500 Booster-Anteil (1.778€/Mo Topf)
  5: 6500,   // 1.500 + 2.499 + ~2.500 Booster-Anteil (2.205€/Mo Topf)
};
// Hinweis: Mit aktivem Pflegedienst-Booster (§ 45a) steigt die Schwelle
// automatisch durch höheres total – kein separater Threshold nötig.

// Konstante Budgets unabhängig vom Pflegegrad
export const ENTLASTUNGSBETRAG_MONTHLY = 125;        // 1.500€/Jahr
export const VERHINDERUNGSPFLEGE_YEARLY = 1612;
export const KURZZEITPFLEGE_TRANSFER = 887;
export const VP_MAX_YEARLY = VERHINDERUNGSPFLEGE_YEARLY + KURZZEITPFLEGE_TRANSFER; // 2.499€

export interface WizardAnswers {
  care_level: Pflegegrad;
  uses_entlastungsbetrag: "yes" | "partially" | "no";
  plans_verhinderungspflege: boolean;
  knows_kurzzeitpflege_transfer: boolean;
  uses_pflegedienst: boolean;
  pflegedienst_sachleistung_monthly: number; // € pro Monat (§ 38 Kombinationsleistung)
  smart_trade_willing: boolean;
  works_under_30h: boolean;
}

export interface BudgetBreakdown {
  entlastung: number;        // jährlich
  vp: number;                // jährlich
  umwandlung: number;        // jährlich (40% Booster auf Restbudget)
  rente: number;             // symbolisch
  total: number;             // jährlich (Cash/Service-Potenzial)

  // § 38 Kombinationsleistung
  pflegegeldMonthly: number;            // ggf. anteilig gekürzt
  pflegegeldFullMonthly: number;        // Vollanspruch (vor Kürzung)
  sachleistungUsedMonthly: number;      // vom Pflegedienst verbraucht
  sachleistungRemainingMonthly: number; // Rest für Booster
  combinationActive: boolean;           // true wenn Pflegedienst > 0
  noBoosterRoom: boolean;               // true wenn Sachleistung voll verbraucht
  optimizedThreshold: number;           // pflegegradabhängige Optimierungsschwelle
}

export function calculateBudget(a: Partial<WizardAnswers>): BudgetBreakdown {
  const pg = (a.care_level ?? 2) as Pflegegrad;
  const budget = CARE_BUDGETS_2026[pg] ?? CARE_BUDGETS_2026[2];

  // Entlastungsbetrag: 1.500€/Jahr falls ungenutzt, 750€ falls teilweise
  let entlastung = 0;
  if (a.uses_entlastungsbetrag === "no") entlastung = ENTLASTUNGSBETRAG_MONTHLY * 12;
  else if (a.uses_entlastungsbetrag === "partially") entlastung = (ENTLASTUNGSBETRAG_MONTHLY * 12) / 2;

  // Verhinderungspflege: voller Topf wenn kein Kurzzeitpflege-Transfer bekannt
  const vp = a.knows_kurzzeitpflege_transfer === false ? VP_MAX_YEARLY : VERHINDERUNGSPFLEGE_YEARLY;

  // § 38 SGB XI Kombinationsleistung
  const usesService = a.uses_pflegedienst === true;
  const rawPflegedienst = Math.max(0, Number(a.pflegedienst_sachleistung_monthly ?? 0));
  const sachleistungUsedMonthly = usesService
    ? Math.min(rawPflegedienst, budget.sachleistung)
    : 0;
  const sachleistungQuote = budget.sachleistung > 0
    ? sachleistungUsedMonthly / budget.sachleistung
    : 0;
  const pflegegeldMonthly = budget.pflegegeld * (1 - sachleistungQuote);
  const sachleistungRemainingMonthly = Math.max(0, budget.sachleistung - sachleistungUsedMonthly);

  // 40%-Umwandlung (§ 45a) – NUR wenn zugelassener Pflegedienst aktiv
  const maxUmwandlung = budget.sachleistung * 0.4;
  const umwandlungMonthly = usesService
    ? Math.min(maxUmwandlung, sachleistungRemainingMonthly)
    : 0;
  const umwandlung = umwandlungMonthly * 12;

  // Rente: symbolischer Wert (Beitragsanrechnung)
  const rente = a.works_under_30h ? 3600 : 0;

  // Total = nur verfügbares Cash/Service-Budget. Renten-Bonus ist KEIN Cash.
  const total = entlastung + vp + umwandlung;

  return {
    entlastung,
    vp,
    umwandlung,
    rente,
    total,
    pflegegeldMonthly,
    pflegegeldFullMonthly: budget.pflegegeld,
    sachleistungUsedMonthly,
    sachleistungRemainingMonthly,
    combinationActive: usesService && sachleistungUsedMonthly > 0,
    noBoosterRoom: usesService && umwandlung === 0,
    optimizedThreshold: OPTIMIZED_THRESHOLD[pg],
  };
}

export function formatEuro(value: number): string {
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
}
