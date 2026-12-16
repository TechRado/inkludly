import { LEISTUNGSBETRAEGE_2027_HINWEIS } from "@/content/entlastung45b";

export function BudgetRulesPendingNotice() {
  return (
    <div data-testid="budget-rules-pending">
      <p className="text-sm text-slate-600 leading-relaxed">{LEISTUNGSBETRAEGE_2027_HINWEIS}</p>
    </div>
  );
}
