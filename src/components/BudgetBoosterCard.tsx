import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  RefreshCw,
  FileText,
  Info,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Check,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  GEMEINSAMER_JAHRESBETRAG,
  type WizardAnswers,
  calculateBudget,
  formatEuro,
} from "@/lib/careBudgets2026";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  profile: (Partial<WizardAnswers> & { wizard_completed?: boolean; external_spent?: number | null }) | null;
}

const BudgetBoosterCard = ({ profile }: Props) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [externalSpent, setExternalSpent] = useState<number>(0);

  // Sammle alle externen Ausgaben dieses Jahres aus billing_submissions + manuell erfasste external_spent.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString();
      const { data: subs } = await supabase
        .from("billing_submissions")
        .select("amount, billing_history!inner(parent_id, created_at)")
        .gte("created_at", yearStart);
      const subsTotal =
        (subs ?? [])
          .filter((s: any) => s.billing_history?.parent_id === user.id)
          .reduce((sum: number, s: any) => sum + (Number(s.amount) || 0), 0) || 0;
      const manual = Number((profile as any)?.external_spent ?? 0) || 0;
      if (!cancelled) setExternalSpent(subsTotal + manual);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, (profile as any)?.external_spent]);

  const breakdown = useMemo(
    () => calculateBudget(profile ?? {}, externalSpent),
    [profile, externalSpent],
  );
  const [displayValue, setDisplayValue] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);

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

  if (!profile || !profile.wizard_completed) {
    return (
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => navigate("/budget-wizard")}
        className="w-full p-7 rounded-[2.5rem] bg-gradient-to-br from-emerald-100 via-sky-50 to-emerald-50 border-2 border-emerald-200 text-left hover:scale-[1.01] transition-transform"
      >
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white flex items-center justify-center shadow-sm">
            <Sparkles className="w-7 h-7 text-emerald-600" />
          </div>
          <div className="flex-1">
            <p className="text-base font-black text-slate-800">Dein inkludly Budget-Booster</p>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              3 Min Check → bis zu mehrere Tausend € freischalten
            </p>
          </div>
        </div>
        <div className="mt-5 inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-white px-3 py-1.5 rounded-full">
          <TrendingUp className="w-3 h-3" /> Budget-Check starten
        </div>
      </motion.button>
    );
  }

  const isOptimized = breakdown.total >= breakdown.optimizedThreshold;

  // Collapsed mini-row (default on home screen)
  if (!cardOpen) {
    return (
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setCardOpen(true)}
        className="w-full p-5 rounded-[2rem] bg-gradient-to-br from-emerald-50 via-sky-50 to-emerald-50 border-2 border-emerald-100 flex items-center gap-4 hover:scale-[1.005] transition-transform text-left"
      >
        <div className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center shadow-sm shrink-0">
          <Sparkles className="w-5 h-5 text-emerald-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">Budget-Booster</p>
          <p className="text-lg font-black bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent leading-tight">
            {formatEuro(breakdown.total)} <span className="text-[10px] font-bold text-slate-500">/ Jahr</span>
          </p>
        </div>
        {isOptimized ? (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-[10px] font-black">
            <Check className="w-3 h-3" strokeWidth={3} /> Optimiert
          </span>
        ) : (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 text-[10px] font-black">
            <Sparkles className="w-3 h-3" /> Potenzial
          </span>
        )}
        <ChevronDown className="w-5 h-5 text-emerald-600 shrink-0" />
      </motion.button>
    );
  }

  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-7 rounded-[2.5rem] bg-gradient-to-br from-emerald-50 via-sky-50 to-emerald-50 border-2 border-emerald-100 relative overflow-hidden"
      >
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-white/40 rounded-full blur-2xl" />

        <div className="relative z-10">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <p className="text-[10px] font-black uppercase text-emerald-700 tracking-widest">Budget-Booster</p>
            </div>

            <Dialog>
              <DialogTrigger asChild>
                <button className="p-1 hover:bg-emerald-100 rounded-full transition-colors">
                  <HelpCircle className="w-4 h-4 text-emerald-600" />
                </button>
              </DialogTrigger>
              <DialogContent className="rounded-[2.5rem] max-w-[90vw] sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-black">Wie funktioniert das?</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <PillarInfo
                    title="1. Dein Taschengeld"
                    desc="Von der Kasse. Miete, Essen, Windeln – dafür ist es da."
                    color="bg-slate-100 text-slate-700"
                  />
                  <PillarInfo
                    title="2. Dein Pausengeld"
                    desc="Sitter-Budget aus dem gemeinsamen Jahresbetrag § 42a SGB XI. Berührt dein Bargeld nicht (solange der Sitter weniger als 8 Std. am Stück bleibt!)."
                    color="bg-sky-100 text-sky-700"
                  />
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* HERO ZAHL */}
          <p className="text-xs font-bold text-slate-500">Voraussichtliches Jahres-Potenzial</p>
          <p className="text-5xl font-black bg-gradient-to-r from-emerald-600 to-sky-600 bg-clip-text text-transparent mt-2 leading-none">
            {formatEuro(displayValue)}
          </p>
          <p className="mt-1 text-[10px] text-slate-500 leading-snug">
            Unverbindliche Simulation. Finale Entscheidung deiner Pflegekasse. Keine Rechtsberatung.
          </p>

          {/* STATUS BADGE */}
          <div className="mt-4">
            {isOptimized ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-black">
                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                Budget optimiert
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 text-amber-700 text-xs font-black">
                <Sparkles className="w-3.5 h-3.5" />
                Potenzial entdeckt
              </span>
            )}
          </div>

          {/* Renten-Bonus */}
          {breakdown.rente === 1 && (
            <button
              onClick={() => navigate("/antrag-rentenversicherung")}
              className="mt-5 w-full p-4 rounded-2xl bg-white/60 border border-emerald-100 hover:bg-white transition-colors text-left flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-slate-700">
                  ✓ Rentenversicherungsanspruch vorhanden
                </p>
                <p className="text-[10px] text-slate-500 leading-snug">
                  Die Pflegekasse zahlt Rentenbeiträge für dich. Mehr erfahren →
                </p>
              </div>
            </button>
          )}

          {/* TOGGLE */}
          <button
            onClick={() => setExpanded((e) => !e)}
            className="mt-5 w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-white/70 hover:bg-white text-emerald-700 text-xs font-black transition-colors"
          >
            {expanded ? (
              <>
                Details ausblenden <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                Details anzeigen <ChevronDown className="w-4 h-4" />
              </>
            )}
          </button>

          {/* DETAILS (collapsible) */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="pt-5 space-y-5">
                  {/* Breakdown */}
                  <div className="space-y-2">
                    <RowWithInfo
                      label="Entlastungsbetrag"
                      value={breakdown.entlastung}
                      info="125€/Monat für Hilfe im Haushalt oder Betreuung."
                    />
                    <RowWithInfo
                      label="Verhinderungspflege"
                      value={breakdown.vp}
                      info="Gemeinsamer Jahresbetrag § 42a SGB XI — flexibel für Verhinderungs- und Kurzzeitpflege nutzbar."
                    />

                    <div className="mt-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-black text-emerald-700">Dein Sitter-Budget 🎯</p>
                        <p className="text-lg font-black text-emerald-700">
                          {formatEuro(breakdown.vpRemaining)}
                          <span className="text-[10px] text-slate-500 font-bold ml-1">
                            / {formatEuro(breakdown.vp)}
                          </span>
                        </p>
                      </div>
                      <p className="text-[10px] text-slate-600 leading-snug">
                        Gemeinsamer Jahresbetrag § 42a SGB XI — flexibel für Verhinderungs- und Kurzzeitpflege nutzbar.
                      </p>
                      {breakdown.vpSpent > 0 && (
                        <p className="mt-2 text-[10px] text-slate-600 font-medium leading-snug">
                          Bereits abgerechnet: <span className="font-black">{formatEuro(breakdown.vpSpent)}</span>
                        </p>
                      )}
                      {breakdown.vp < GEMEINSAMER_JAHRESBETRAG && (
                        <p className="mt-2 text-[10px] text-amber-700 font-medium leading-snug">
                          ⚠️ Bereits teilweise genutzt — Restwert wird angezeigt.
                        </p>
                      )}
                      {breakdown.vpRemaining === 0 && (
                        <p className="mt-2 text-[10px] text-rose-600 font-black leading-snug">
                          ⚠️ Budget aufgebraucht!
                        </p>
                      )}
                      <p className="mt-2 text-[10px] text-slate-500 leading-snug">
                        Das beste Budget für deine inkludly-Sitter — kein Cash, direkt mit der Kasse abgerechnet.
                      </p>
                    </div>
                  </div>

                  {/* CTAs */}
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => navigate("/antrag-rentenversicherung")}
                      variant="outline"
                      className="rounded-2xl font-bold text-xs h-10 bg-white/70 border-emerald-200 hover:bg-white transition-all shadow-sm relative"
                    >
                      <FileText className="w-3.5 h-3.5 mr-1" /> Rentenantrag
                      {(profile as any)?.pension_application_generated_at && (
                        <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shadow-md">
                          <Check className="w-3 h-3 text-white" strokeWidth={3} />
                        </span>
                      )}
                    </Button>
                    <Button
                      onClick={() => navigate("/budget-wizard")}
                      className="rounded-2xl font-bold text-xs h-10 bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-200"
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1" /> Neu berechnen
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </TooltipProvider>
  );
};

const RowWithInfo = ({ label, value, info }: { label: string; value: number; info: string }) => (
  <div className="flex items-center justify-between text-xs">
    <div className="flex items-center gap-1 group">
      <span className="text-slate-600 font-medium">{label}</span>
      <Tooltip>
        <TooltipTrigger>
          <Info className="w-3 h-3 text-slate-300 group-hover:text-emerald-500 transition-colors" />
        </TooltipTrigger>
        <TooltipContent className="bg-slate-800 text-white border-none rounded-xl p-2 text-[10px] max-w-[200px]">
          {info}
        </TooltipContent>
      </Tooltip>
    </div>
    <span className="font-black text-slate-800">{formatEuro(value)}</span>
  </div>
);

const PillarInfo = ({ title, desc, color }: { title: string; desc: string; color: string }) => (
  <div className={`p-4 rounded-2xl ${color} flex gap-3 items-start`}>
    <div className="mt-1">
      <div className="w-2 h-2 rounded-full bg-current opacity-40" />
    </div>
    <div>
      <p className="font-black text-sm mb-1">{title}</p>
      <p className="text-xs opacity-80 leading-relaxed">{desc}</p>
    </div>
  </div>
);

export default BudgetBoosterCard;
