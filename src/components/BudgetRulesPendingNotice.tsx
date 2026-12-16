import { FRAG_DEINE_PFLEGEKASSE, LEISTUNGSBETRAEGE_2027_HINWEIS } from "@/content/entlastung45b";

export function BudgetRulesPendingNotice() {
  return (
    <div data-testid="budget-rules-pending" className="space-y-2">
      <p className="text-sm text-slate-600 leading-relaxed">{LEISTUNGSBETRAEGE_2027_HINWEIS}</p>
      <p className="text-sm text-slate-600 leading-relaxed">{FRAG_DEINE_PFLEGEKASSE}</p>
    </div>
  );
}
