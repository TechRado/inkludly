import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AlertTriangle, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { isFeatureEnabled } from "@/lib/featureFlags";

const YEARLY_ENTLASTUNGSBETRAG = 1572; // 131 € × 12, § 45b SGB XI

/** 30. Juni, 23:59:59 des laufenden Jahres. Danach kein Rest-Hinweis mehr. */
export function isPastEntlastungDeadline(now = new Date()) {
  const deadline = new Date(now.getFullYear(), 5, 30, 23, 59, 59);
  return now > deadline;
}

export default function EntlastungsbetragGuard() {
  const { user, profile } = useAuth();
  const rulesApproved = isFeatureEnabled("calculatorRules2027Approved");
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!rulesApproved) return;

    let cancelled = false;
    const calc = async () => {
      if (!user) return;
      const today = new Date();
      const currentYear = today.getFullYear();
      const priorYear = currentYear - 1;

      // Nur bis 30. Juni anzeigen
      if (isPastEntlastungDeadline(today)) {
        if (!cancelled) setRemaining(0);
        return;
      }

      // Lade alle billing_history des Users im Vorjahr
      const { data: history } = await supabase
        .from("billing_history")
        .select("total_amount, period_start, created_at")
        .eq("parent_id", user.id);

      const usedPriorYear = (history ?? [])
        .filter((h) => {
          const ref = h.period_start ?? h.created_at;
          if (!ref) return false;
          const y = new Date(ref).getFullYear();
          return y === priorYear;
        })
        .reduce((sum, h) => sum + Number(h.total_amount ?? 0), 0);

      const externalSpent = Number(profile?.external_spent ?? 0);
      const totalUsed = usedPriorYear + externalSpent;
      const left = Math.max(0, YEARLY_ENTLASTUNGSBETRAG - totalUsed);

      if (!cancelled) setRemaining(left);
    };
    calc();
    return () => {
      cancelled = true;
    };
  }, [rulesApproved, user, profile?.external_spent]);

  if (!rulesApproved) {
    // Kein Betrag und kein zweiter Rechner-Hinweis: der steht auf der Budget-Karte.
    // Ohne Login und nach dem 30.06. bleibt der Guard leer. billing_history wird nicht gelesen.
    return null;
  }

  if (remaining === null || remaining <= 0) return null;

  const currentYear = new Date().getFullYear();
  const priorYear = currentYear - 1;

  return (
    <div className="p-5 bg-gradient-to-r from-amber-50 to-yellow-50 rounded-pill border-2 border-amber-200">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center shadow-sm shrink-0">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <p className="text-sm font-bold text-slate-800">⏳ Restguthaben aus {priorYear}</p>
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button type="button" className="text-amber-600 hover:text-amber-700">
                    <Info className="w-3.5 h-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">
                  Schätzung auf Basis deiner Vorjahres-Anträge (1.572 € Jahresbudget). Bitte mit deiner Kasse abgleichen.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            Du hast noch{" "}
            <strong className="text-amber-700">
              {remaining.toFixed(2).replace(".", ",")} €
            </strong>{" "}
            Entlastungsbetrag aus {priorYear}. Nutze sie bis zum{" "}
            <strong>30.06.{currentYear}</strong>, bevor sie verfallen!
          </p>
        </div>
      </div>
    </div>
  );
}
