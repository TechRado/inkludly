import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  RefreshCw,
  FileText,
  Info,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Check,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  CARE_BUDGETS_2026,
  GEMEINSAMER_JAHRESBETRAG,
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

  const pg = (profile.care_level ?? 3) as Pflegegrad;
  // § 38 Kombinationsleistung: Slider-Max basiert auf gekürztem Pflegegeld
  const pflegegeldAvailable = breakdown.pflegegeldMonthly;
  const traded = (pflegegeldAvailable * tradePercent[0]) / 100;
  const cashRemaining = pflegegeldAvailable - traded;
  const serviceGain = traded * 2.5;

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
                    desc="Sitter-Budget. Berührt dein Bargeld nicht (solange der Sitter weniger als 8 Std. am Stück bleibt!)."
                    color="bg-sky-100 text-sky-700"
                  />
                  <PillarInfo
                    title="3. Pflegedienst-Booster"
                    desc="Falls du einen zugelassenen Pflegedienst nutzt: Bis zu 40% des ungenutzten Sachleistungsbudgets (§ 45a SGB XI) werden als Betreuungsbudget freigeschaltet."
                    color="bg-emerald-100 text-emerald-700"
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

          {/* Kombinationsleistung-Hinweis */}
          {breakdown.combinationActive && (
            <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2">
              <span className="text-base leading-none mt-0.5">⚠️</span>
              <p className="text-[11px] text-amber-800 leading-snug">
                Dein Pflegedienst ({formatEuro(breakdown.sachleistungUsedMonthly)}/Mon) reduziert dein
                Bar-Pflegegeld auf <strong>{formatEuro(breakdown.pflegegeldMonthly)}/Mon</strong> (Kombinationsleistung
                § 38 SGB XI).
              </p>
            </div>
          )}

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
                        <p className="text-lg font-black text-emerald-700">{formatEuro(breakdown.vp)}</p>
                      </div>
                      <p className="text-[10px] text-slate-600 leading-snug">
                        Gemeinsamer Jahresbetrag § 42a SGB XI — flexibel für Verhinderungs- und Kurzzeitpflege nutzbar.
                      </p>
                      {breakdown.vp < GEMEINSAMER_JAHRESBETRAG && (
                        <p className="mt-2 text-[10px] text-amber-700 font-medium leading-snug">
                          ⚠️ Bereits teilweise genutzt — Restwert wird angezeigt.
                        </p>
                      )}
                      <p className="mt-2 text-[10px] text-slate-500 leading-snug">
                        Das beste Budget für deine inkludly-Sitter — kein Cash, direkt mit der Kasse abgerechnet.
                      </p>
                    </div>
                    {breakdown.umwandlung > 0 && (
                      <RowWithInfo
                        label="Pflegedienst-Booster (§ 45a)"
                        value={breakdown.umwandlung}
                        info="Nur verfügbar wenn du einen zugelassenen Pflegedienst nutzt. Bis zu 40% deines ungenutzten Sachleistungsbudgets können in zusätzliche Betreuungsleistungen umgewandelt werden. Nicht anwendbar für private Sitter ohne Landesanerkennung."
                      />
                    )}
                  </div>

                  {!profile?.uses_pflegedienst && (
                    <button
                      onClick={() => navigate("/budget-wizard")}
                      className="mt-3 w-full p-3 rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 transition-colors text-left flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0 text-base">
                        🔓
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-black text-emerald-700">
                          Noch mehr rausholen?
                        </p>
                        <p className="text-[10px] text-slate-500 leading-snug">
                          Mit einem Pflegedienst schaltest du zusätzliches Budget frei (§ 45a SGB XI).
                        </p>
                      </div>
                      <span className="text-emerald-500 text-xs font-black shrink-0">→</span>
                    </button>
                  )}

                  {/* Sitter-Hebel ODER Error-State (kein Spielraum) */}
                  {profile?.uses_pflegedienst === true && breakdown.noBoosterRoom ? (
                    <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-200">
                      <div className="flex items-start gap-3">
                        <span className="text-2xl leading-none">🚫</span>
                        <div className="flex-1">
                          <p className="text-xs font-black text-amber-800 mb-1">Kein Sitter-Booster möglich</p>
                          <p className="text-[11px] text-amber-700 leading-snug">
                            Dein aktuelles Setup schöpft die Sachleistungen bereits voll aus.
                            Momentan ist kein zusätzlicher Sitter-Booster über die 40%-Umwandlung möglich.
                          </p>
                          <p className="text-[11px] text-amber-700 leading-snug mt-2">
                            <strong>Tipp:</strong> Reduzierst du den Pflegedienst um {formatEuro(250)},
                            schaltest du ca. {formatEuro(100)} Sitter-Budget pro Monat frei.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-5 rounded-2xl bg-white/70 backdrop-blur shadow-inner">
                      <div className="flex items-center justify-between mb-3">
                        <div>
                          <p className="text-xs font-black text-slate-700">Der Sitter-Hebel</p>
                          <p className="text-[10px] text-slate-500">Dein Geld-Tausch</p>
                        </div>
                        <div className="px-2 py-1 bg-emerald-100 rounded-lg">
                          <p className="text-[10px] font-black text-emerald-700">100 € → 250 €</p>
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-600 leading-relaxed bg-emerald-50/60 p-3 rounded-xl border border-emerald-100/60 mb-4">
                        Stell dir vor, du tauschst <strong>100 €</strong> gegen einen{" "}
                        <strong>250 €-Gutschein</strong> für einen Babysitter. Du hast zwar 100 € weniger Pflegegeld
                        auf dem Konto, aber Babysitting im Wert von 250 €. Mega-Deal für deine Entlastung!
                      </p>

                      <Slider value={tradePercent} onValueChange={setTradePercent} max={100} step={5} />

                      {/* Live-Visualisierung: gegenläufige Balken */}
                      <div className="mt-4 space-y-2">
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                            <span className="text-slate-500 uppercase tracking-wide">Pflegegeld (Cash)</span>
                            <span className="text-slate-700 font-black">{formatEuro(cashRemaining)}</span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              className="h-full bg-slate-400"
                              animate={{ width: `${pflegegeldAvailable > 0 ? (cashRemaining / pflegegeldAvailable) * 100 : 0}%` }}
                              transition={{ duration: 0.25 }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-bold mb-1">
                            <span className="text-emerald-600 uppercase tracking-wide">Sitter-Hilfe</span>
                            <span className="text-emerald-700 font-black">+{formatEuro(serviceGain)}</span>
                          </div>
                          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div
                              className="h-full bg-gradient-to-r from-emerald-400 to-sky-400"
                              animate={{ width: `${tradePercent[0]}%` }}
                              transition={{ duration: 0.25 }}
                            />
                          </div>
                        </div>
                      </div>

                      <AnimatePresence>
                        {tradePercent[0] > 0 && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mt-3 flex items-center justify-center gap-2 bg-gradient-to-r from-emerald-500 to-sky-500 text-white p-2.5 rounded-xl shadow-md shadow-emerald-200"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <p className="text-[11px] font-black">
                              Dein Gewinn: +{formatEuro(serviceGain - traded)} an Hilfe
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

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
