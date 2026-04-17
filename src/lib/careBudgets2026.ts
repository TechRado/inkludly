// Pflegebudgets 2026 für Pflegegrade 2-5
// Quelle: Pflegeversicherung SGB XI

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
  smart_trade_willing: boolean;
  works_under_30h: boolean;
}

export interface BudgetBreakdown {
  entlastung: number;        // jährlich
  vp: number;                // jährlich
  umwandlung: number;        // jährlich (40% Booster)
  rente: number;             // symbolisch
  total: number;             // jährlich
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

  // 40%-Umwandlung nur ohne Pflegedienst sinnvoll voll nutzbar
  const umwandlung = a.uses_pflegedienst === false ? budget.maxUmwandlung * 12 : 0;

  // Rente: symbolischer Wert (Beitragsanrechnung)
  const rente = a.works_under_30h ? 3600 : 0;

  // Total = nur verfügbares Cash/Service-Budget. Renten-Bonus ist KEIN Cash,
  // sondern eine Beitragszahlung in die Rentenkasse → separat anzeigen.
  const total = entlastung + vp + umwandlung;
  return { entlastung, vp, umwandlung, rente, total };
}

export function formatEuro(value: number): string {
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(value);
}
