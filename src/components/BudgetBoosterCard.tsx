import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, RefreshCw, FileText, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  CARE_BUDGETS_2026,
  type Pflegegrad,
  type WizardAnswers,
  calculateBudget,
  formatEuro,
} from "@/lib/careBudgets2026";

interface Props {
  profile: (Partial<WizardAnswers> & { wizard_completed?: boolean }) | null;
}

const BudgetBoosterCard = ({ profile }: Props) => {
  const navigate = useNavigate();
  const breakdown = useMemo(() => calculateBudget(profile ?? {}), [profile]);
  const [displayValue, setDisplayValue] = useState(0);
  const [tradePercent, setTradePercent] = useState([0]);

  // Counter animation
  useEffect(() => {
    const target = breakdown.total;
    const duration = 900;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [breakdown.total]);

  // Wizard not yet completed
  if (!profile || !profile.wizard_completed) {
    return (
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => navigate("/budget-wizard")}
        className="w-full p-5 rounded-[2.5rem] bg-gradient-to-br from-emerald-100 via-sky-50 to-emerald-50 border-2 border-emerald-200 text-left hover:scale-[1.01] transition-transform"
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-6 h-6 text-emerald-600" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-black text-slate-800">Dein inkludly Budget-Booster</p>
            <p className="text-xs text-slate-500 font-medium mt-0.5">3 Min Check → bis zu mehrere Tausend € freischalten</p>
          </div>
        </div>
        <div className="mt-4 inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-white px-3 py-1.5 rounded-full">
          <TrendingUp className="w-3 h-3" /> Budget-Check starten
        </div>
      </motion.button>
    );
  }

  const pg = (profile.care_level ?? 3) as Pflegegrad;
  const budget = CARE_BUDGETS_2026[pg];

  // Trade-off simulation: % of cash converted to service-hours (1€ Cash ≈ 2.5€ Sachleistung)
  const traded = (budget.pflegegeld * tradePercent[0]) / 100;
  const cashRemaining = budget.pflegegeld - traded;
  const serviceGain = traded * 2.5;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-5 rounded-[2.5rem] bg-gradient-to-br from-emerald-50 via-sky-50 to-emerald-50 border-2 border-emerald-100 relative overflow-hidden"
    >
      <div className="absolute -top-12 -right-12 w-40 h-40 bg-white/40 rounded-full blur-2xl" />

      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="w-4 h-4 text-emerald-600" />
          <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">Budget-Booster</p>
        </div>

        <p className="text-xs font-bold text-slate-500">Total Value Found · jährlich</p>
        <p className="text-4xl font-black bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent mt-1">
          {formatEuro(displayValue)}
        </p>

        {/* Breakdown */}
        <div className="mt-4 space-y-1.5">
          {breakdown.entlastung > 0 && (
            <Row label="Entlastungsbetrag" value={breakdown.entlastung} />
          )}
          {breakdown.vp > 0 && <Row label="Verhinderungspflege" value={breakdown.vp} />}
          {breakdown.umwandlung > 0 && <Row label="40% Umwandlung" value={breakdown.umwandlung} />}
          {breakdown.rente > 0 && <Row label="Rentenbeiträge (geschätzt)" value={breakdown.rente} />}
        </div>

        {/* Trade-off slider */}
        <div className="mt-5 p-4 rounded-2xl bg-white/70 backdrop-blur">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-slate-600">Cash ↔ Sachleistung</p>
            <p className="text-xs font-black text-emerald-700">{tradePercent[0]}% getauscht</p>
          </div>
          <Slider value={tradePercent} onValueChange={setTradePercent} max={100} step={5} />
          <div className="flex items-center justify-between mt-3 text-xs">
            <div>
              <p className="text-slate-400 font-medium">Cash</p>
              <p className="font-black text-slate-700">{formatEuro(cashRemaining)}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-400 font-medium">Service-Stunden</p>
              <p className="font-black text-emerald-600">+{formatEuro(serviceGain)}</p>
            </div>
          </div>
        </div>

        {/* CTAs */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            onClick={() => navigate("/antrag-verhinderungspflege")}
            variant="outline"
            className="rounded-2xl font-bold text-xs h-10 bg-white/70 border-emerald-200 hover:bg-white"
          >
            <FileText className="w-3.5 h-3.5" /> Rentenantrag
          </Button>
          <Button
            onClick={() => navigate("/budget-wizard")}
            className="rounded-2xl font-bold text-xs h-10 bg-emerald-600 hover:bg-emerald-700"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Check erneuern
          </Button>
        </div>
      </div>
    </motion.div>
  );
};

const Row = ({ label, value }: { label: string; value: number }) => (
  <div className="flex items-center justify-between text-xs">
    <span className="text-slate-600 font-medium">{label}</span>
    <span className="font-black text-slate-800">{formatEuro(value)}</span>
  </div>
);

export default BudgetBoosterCard;
