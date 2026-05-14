import type { BudgetBreakdown } from "./careBudgets2026";

/**
 * Liefert nutzerlesbare Warnungen zu einem berechneten Budget.
 * Reine Lesefunktion — keine Mutation, keine Side-Effects.
 *
 * Schwellenwerte beziehen sich auf den **VP-Topf** (Gemeinsamer Jahresbetrag
 * § 42a SGB XI), nicht auf `total`, da `total` Entlastung + VP-Rest mischt.
 */
export type BudgetWarningSeverity = "info" | "warning" | "danger";

export interface BudgetWarning {
  severity: BudgetWarningSeverity;
  message: string;
}

const WARN_THRESHOLD = 0.9; // 90 % verbraucht

export function validateBudget(budget: BudgetBreakdown): BudgetWarning[] {
  const warnings: BudgetWarning[] = [];

  if (budget.total < 0) {
    warnings.push({
      severity: "danger",
      message: "Budget-Berechnung ungültig (negativer Gesamtbetrag).",
    });
  }

  if (budget.vp > 0 && budget.vpSpent > budget.vp) {
    warnings.push({
      severity: "danger",
      message: "VP-Budget überschritten.",
    });
  } else if (budget.vp > 0 && budget.vpSpent >= budget.vp * WARN_THRESHOLD) {
    warnings.push({
      severity: "warning",
      message: "Mehr als 90 % des VP-Budgets verbraucht.",
    });
  }

  return warnings;
}
