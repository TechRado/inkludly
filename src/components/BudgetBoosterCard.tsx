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
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  GEMEINSAMER_JAHRESBETRAG,
  ENTLASTUNGSBETRAG_MONTHLY,
  type WizardAnswers,
  calculateBudget,
  formatEuro,
} from "@/lib/careBudgets2026";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  profile:
    | (Partial<WizardAnswers> & {
        wizard_completed?: boolean;
        external_spent?: number | null;
      })
    | null;
}

const JAHRES_MAXIMUM = GEMEINSAMER_JAHRESBETRAG + ENTLASTUNGSBETRAG_MONTHLY * 12;

// Animated counter hook
function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min((t - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

// Mini donut ring component
function BudgetRing({ spent, total, size = 64 }: { spent: number; total: number; size?: number }) {
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = total > 0 ? Math.min(spent / total, 1) : 0;
  const dash = pct * circ;
  const color = pct >= 0.9 ? "#ef4444" : pct >= 0.7 ? "#f59e0b" : "#10b981";

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[11px] font-black text-slate-700">{Math.round(pct * 100)}%</span>
        <span className="text-[8px] text-slate-400 font-bold">genutzt</span>
      </div>
    </div>
  );
}

export default function BudgetBoosterCard({ profile }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [externalSpent, setExternalSpent] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const yearStart = new Date(new Date().getFullYear(), 0, 1).toISOString();
      const { data: subs } = await supabase
        .from("billing_submissions")
        .select("amount, billing_history!inner(parent_id, created_at)")
        .gte("created_at", yearStart);
      const subsTotal = (subs ?? [])
        .filter((s: any) => s.billing_history?.parent_id === user.id)
        .reduce((sum: number, s: any) => sum + (Number(s.amount) || 0), 0);
      const manual = Number((profile as any)?.external_spent ?? 0) || 0;
      if (!cancelled) setExternalSpent(subsTotal + manual);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, (profile as any)?.external_spent]);

  const breakdown = useMemo(() => calculateBudget(profile ?? {}, externalSpent), [profile, externalSpent]);

  const displayTotal = useCountUp(breakdown.total);
  const isOptimized = breakdown.total >= breakdown.optimizedThreshold;
  const vpPct = breakdown.vp > 0 ? Math.min(breakdown.vpSpent / breakdown.vp, 1) : 0;

  // ── WIZARD CTA (nicht ausgefüllt) ──
  if (!profile || !profile.wizard_completed) {
    return (
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => navigate("/budget-wizard")}
        className="w-full p-6 rounded-[2.5rem] bg-gradient-to-br 
        from-emerald-500 to-sky-500 text-white text-left 
        hover:scale-[1.01] transition-transform shadow-lg 
        shadow-emerald-300/50 relative overflow-hidden"
      >
        {/* Decorative blobs */}
        <div
          className="absolute -top-8 -right-8 w-32 h-32 
        bg-white/10 rounded-full blur-2xl"
        />
        <div
          className="absolute -bottom-4 -left-4 w-20 h-20 
        bg-white/10 rounded-full blur-xl"
        />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-12 h-12 rounded-2xl bg-white/20 
            backdrop-blur-sm flex items-center justify-center"
            >
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <div>
              <p
                className="text-[10px] font-black uppercase 
              tracking-widest opacity-80"
              >
                inkludly
              </p>
              <p className="text-base font-black leading-tight">Budget-Booster starten</p>
            </div>
          </div>

          <p className="text-sm opacity-90 leading-relaxed mb-4">
            3 Minuten · bis zu <strong>{formatEuro(JAHRES_MAXIMUM)}</strong> pro Jahr freischalten
          </p>

          <div className="flex flex-wrap gap-2">
            {[
              `${formatEuro(GEMEINSAMER_JAHRESBETRAG)} Sitter`,
              `${formatEuro(ENTLASTUNGSBETRAG_MONTHLY * 12)} Entlastung`,
              "Renten-Check",
            ].map((label) => (
              <span
                key={label}
                className="text-[10px] font-bold bg-white/20 
                px-2.5 py-1 rounded-full"
              >
                {label}
              </span>
            ))}
          </div>

          <div
            className="mt-4 inline-flex items-center gap-1.5 
          bg-white text-emerald-600 px-4 py-2 rounded-2xl 
          text-xs font-black shadow-sm"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            Budget-Check starten →
          </div>
        </div>
      </motion.button>
    );
  }

  // ── COLLAPSED MINI-CARD ──
  if (!cardOpen) {
    return (
      <motion.button
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setCardOpen(true)}
        className="w-full p-4 rounded-[2rem] bg-gradient-to-br 
        from-emerald-50 via-sky-50 to-emerald-50 border-2 
        border-emerald-100 flex items-center gap-3 
        hover:scale-[1.005] hover:border-emerald-200 
        transition-all text-left group"
      >
        {/* Icon */}
        <div
          className="w-11 h-11 rounded-2xl bg-white flex 
        items-center justify-center shadow-sm shrink-0 
        group-hover:shadow-md transition-shadow"
        >
          <Sparkles className="w-5 h-5 text-emerald-600" />
        </div>

        {/* Text */}
        <div className="flex-1 min-w-0">
          <p
            className="text-[10px] font-black uppercase 
          text-emerald-700 tracking-widest"
          >
            Budget-Booster
          </p>
          <div className="flex items-baseline gap-1.5">
            <p
              className="text-xl font-black bg-gradient-to-r 
            from-emerald-600 to-sky-600 bg-clip-text 
            text-transparent leading-tight"
            >
              {formatEuro(breakdown.total)}
            </p>
            <span className="text-[10px] font-bold text-slate-400">/ Jahr</span>
          </div>
          {breakdown.vpSpent > 0 && (
            <p className="text-[10px] text-amber-600 font-bold">Sitter noch: {formatEuro(breakdown.vpRemaining)}</p>
          )}
        </div>

        {/* Status + Ring */}
        <div className="flex items-center gap-2 shrink-0">
          {isOptimized ? (
            <span
              className="hidden sm:inline-flex items-center 
            gap-1 px-2 py-1 rounded-full bg-emerald-100 
            text-emerald-700 text-[10px] font-black"
            >
              <Check className="w-3 h-3" strokeWidth={3} />
              Optimiert
            </span>
          ) : (
            <span
              className="hidden sm:inline-flex items-center 
            gap-1 px-2 py-1 rounded-full bg-amber-100 
            text-amber-700 text-[10px] font-black"
            >
              <Zap className="w-3 h-3" />
              Potenzial
            </span>
          )}
          <ChevronDown className="w-5 h-5 text-emerald-500" />
        </div>
      </motion.button>
    );
  }

  // ── EXPANDED CARD ──
  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[2.5rem] overflow-hidden border-2 
        border-emerald-100"
      >
        {/* Hero-Header mit Gradient */}
        <div
          className="bg-gradient-to-br from-emerald-500 
        via-emerald-600 to-sky-600 p-6 relative overflow-hidden"
        >
          <div
            className="absolute -top-10 -right-10 w-40 h-40 
          bg-white/10 rounded-full blur-2xl"
          />
          <div
            className="absolute -bottom-6 -left-6 w-28 h-28 
          bg-white/10 rounded-full blur-xl"
          />

          <div className="relative z-10">
            {/* Header row */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-white/80" />
                <p
                  className="text-[10px] font-black uppercase 
                text-white/80 tracking-widest"
                >
                  Budget-Booster
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      className="p-1.5 rounded-full 
                    bg-white/20 hover:bg-white/30 transition-colors"
                    >
                      <HelpCircle className="w-4 h-4 text-white" />
                    </button>
                  </DialogTrigger>
                  <DialogContent
                    className="rounded-[2.5rem] 
                  max-w-[90vw] sm:max-w-md"
                  >
                    <DialogHeader>
                      <DialogTitle className="text-2xl font-black">Wie funktioniert das?</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 mt-4">
                      <PillarInfo
                        title="1. Entlastungsbetrag"
                        desc="125 € pro Monat (1.500 €/Jahr) für Haushaltshilfe oder Betreuung — separat vom Sitter-Budget."
                        color="bg-slate-100 text-slate-700"
                      />
                      <PillarInfo
                        title="2. Sitter-Budget (§ 42a SGB XI)"
                        desc={`${formatEuro(GEMEINSAMER_JAHRESBETRAG)} pro Jahr — flexibel für Verhinderungs- und Kurzzeitpflege. Kein Transfer mehr nötig, ein gemeinsamer Topf.`}
                        color="bg-sky-100 text-sky-700"
                      />
                      <PillarInfo
                        title="3. Rentenversicherung (§ 44 SGB XI)"
                        desc="Wenn du unter 30h/Woche arbeitest, zahlt die Pflegekasse Rentenbeiträge für dich — so als hättest du einen Job."
                        color="bg-violet-100 text-violet-700"
                      />
                    </div>
                  </DialogContent>
                </Dialog>
                <button
                  onClick={() => setCardOpen(false)}
                  className="p-1.5 rounded-full bg-white/20 
                  hover:bg-white/30 transition-colors"
                >
                  <ChevronUp className="w-4 h-4 text-white" />
                </button>
              </div>
            </div>

            {/* Hero Zahl */}
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs text-white/70 font-bold mb-1">Jahres-Potenzial</p>
                <p
                  className="text-5xl font-black text-white 
                leading-none"
                >
                  {formatEuro(displayTotal)}
                </p>
                <p
                  className="text-[10px] text-white/60 mt-1.5 
                leading-snug"
                >
                  Unverbindliche Simulation · keine Rechtsberatung
                </p>
              </div>

              {/* Status Badge */}
              <div className="shrink-0 ml-4">
                {isOptimized ? (
                  <div
                    className="flex flex-col items-center gap-1 
                  bg-white/20 backdrop-blur-sm rounded-2xl px-3 py-2"
                  >
                    <Check className="w-5 h-5 text-white" strokeWidth={3} />
                    <span
                      className="text-[10px] font-black 
                    text-white"
                    >
                      Optimiert
                    </span>
                  </div>
                ) : (
                  <div
                    className="flex flex-col items-center gap-1 
                  bg-white/20 backdrop-blur-sm rounded-2xl px-3 py-2"
                  >
                    <Zap className="w-5 h-5 text-amber-200" />
                    <span
                      className="text-[10px] font-black 
                    text-white"
                    >
                      Potenzial
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div
          className="bg-gradient-to-br from-emerald-50 
        via-sky-50 to-emerald-50 p-5 space-y-4"
        >
          {/* Budget-Aufschlüsselung */}
          <div
            className="bg-white/80 rounded-2xl p-4 
          border border-emerald-100 space-y-3"
          >
            <p
              className="text-[10px] font-black uppercase 
            text-slate-400 tracking-widest"
            >
              Aufschlüsselung
            </p>

            <RowWithInfo
              label="Entlastungsbetrag"
              value={breakdown.entlastung}
              info="125 € pro Monat für Haushaltshilfe oder Betreuung (§ 45b SGB XI)."
            />

            {/* VP-Zeile mit Progress */}
            <div>
              <div
                className="flex items-center justify-between 
              text-xs mb-2"
              >
                <div className="flex items-center gap-1 group">
                  <span className="text-slate-600 font-medium">Sitter-Budget § 42a</span>
                  <Tooltip>
                    <TooltipTrigger>
                      <Info
                        className="w-3 h-3 text-slate-300 
                      group-hover:text-emerald-500 transition-colors"
                      />
                    </TooltipTrigger>
                    <TooltipContent
                      className="bg-slate-800 text-white 
                    border-none rounded-xl p-2 text-[10px] max-w-[200px]"
                    >
                      Gemeinsamer Jahresbetrag für Verhinderungs- und Kurzzeitpflege — flexibel nutzbar.
                    </TooltipContent>
                  </Tooltip>
                </div>
                <span className="font-black text-slate-800">{formatEuro(breakdown.vp)}</span>
              </div>

              {/* VP Progress Bar */}
              {breakdown.vpSpent > 0 && (
                <div className="space-y-1">
                  <div
                    className="h-2 bg-slate-100 rounded-full 
                  overflow-hidden"
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${vpPct * 100}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                      className={`h-full rounded-full ${
                        vpPct >= 0.9 ? "bg-rose-500" : vpPct >= 0.7 ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                    />
                  </div>
                  <div
                    className="flex justify-between text-[10px] 
                  text-slate-400"
                  >
                    <span>{formatEuro(breakdown.vpSpent)} genutzt</span>
                    <span
                      className={
                        vpPct >= 0.9
                          ? "text-rose-500 font-bold"
                          : vpPct >= 0.7
                            ? "text-amber-500 font-bold"
                            : "text-emerald-600 font-bold"
                      }
                    >
                      {formatEuro(breakdown.vpRemaining)} übrig
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Divider + Total */}
            <div
              className="pt-2 border-t border-slate-100 
            flex justify-between items-center"
            >
              <span className="text-xs font-black text-slate-600">Gesamt</span>
              <span className="text-base font-black text-emerald-700">{formatEuro(breakdown.total)}</span>
            </div>
          </div>

          {/* VP-Verbrauchs-Karte mit Ring (nur wenn Ausgaben vorhanden) */}
          {breakdown.vpSpent > 0 && (
            <div
              className="bg-white/80 rounded-2xl p-4 
            border border-emerald-100 flex items-center gap-4"
            >
              <BudgetRing spent={breakdown.vpSpent} total={breakdown.vp} size={64} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-slate-700">Dein Sitter-Budget</p>
                <p
                  className="text-2xl font-black text-emerald-700 
                leading-tight"
                >
                  {formatEuro(breakdown.vpRemaining)}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">von {formatEuro(breakdown.vp)} verfügbar</p>
                {breakdown.vpRemaining === 0 && (
                  <p className="text-[10px] text-rose-600 font-black mt-1">⚠️ Budget aufgebraucht</p>
                )}
              </div>
            </div>
          )}

          {/* Renten-Button */}
          {breakdown.rente === 1 && (
            <button
              onClick={() => navigate("/antrag-rentenversicherung")}
              className="w-full p-4 rounded-2xl bg-violet-50 
              border-2 border-violet-100 hover:bg-violet-100 
              transition-colors text-left flex items-center gap-3"
            >
              <div
                className="w-10 h-10 rounded-xl bg-violet-100 
              flex items-center justify-center shrink-0"
              >
                <Sparkles className="w-5 h-5 text-violet-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-violet-700">✓ Rentenversicherungsanspruch</p>
                <p className="text-[10px] text-violet-600 leading-snug">
                  Pflegekasse zahlt Rentenbeiträge für dich. Antrag stellen →
                </p>
              </div>
            </button>
          )}

          {/* Pflegedienst-CTA */}
          {!profile?.uses_pflegedienst && (
            <button
              onClick={() => navigate("/budget-wizard")}
              className="w-full p-3 rounded-2xl border-2 border-dashed 
              border-emerald-300 bg-transparent hover:bg-emerald-50 
              transition-colors text-left flex items-center gap-3"
            >
              <div
                className="w-8 h-8 rounded-xl bg-emerald-100 
              flex items-center justify-center shrink-0 text-base"
              >
                🔓
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-black text-emerald-700">Noch mehr rausholen?</p>
                <p className="text-[10px] text-slate-500 leading-snug">Mit Pflegedienst: +Budget via § 45a SGB XI</p>
              </div>
              <span className="text-emerald-500 text-xs font-black shrink-0">→</span>
            </button>
          )}

          {/* Details Toggle */}
          <button
            onClick={() => setExpanded((e) => !e)}
            className="w-full flex items-center justify-center 
            gap-2 py-2.5 rounded-2xl bg-white/70 hover:bg-white 
            text-emerald-700 text-xs font-black transition-colors 
            border border-emerald-100"
          >
            {expanded ? (
              <>
                Details ausblenden <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                Alle Details <ChevronDown className="w-4 h-4" />
              </>
            )}
          </button>

          {/* Collapsible Details */}
          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="space-y-3 pt-1">
                  {/* Maximum-Hinweis */}
                  <div
                    className="p-3 rounded-2xl bg-white/70 
                  border border-slate-100"
                  >
                    <p
                      className="text-[10px] font-black uppercase 
                    text-slate-400 tracking-widest mb-2"
                    >
                      Maximales Jahrespotenzial
                    </p>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500">Sitter-Budget § 42a</span>
                        <span className="font-bold text-slate-700">{formatEuro(GEMEINSAMER_JAHRESBETRAG)}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-500">Entlastungsbetrag § 45b</span>
                        <span className="font-bold text-slate-700">{formatEuro(ENTLASTUNGSBETRAG_MONTHLY * 12)}</span>
                      </div>
                      <div
                        className="flex justify-between text-xs 
                      font-black pt-1.5 border-t border-slate-100"
                      >
                        <span className="text-slate-700">Maximum</span>
                        <span className="text-emerald-600">{formatEuro(JAHRES_MAXIMUM)}</span>
                      </div>
                    </div>
                  </div>

                  {/* CTAs */}
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => navigate("/antrag-rentenversicherung")}
                      variant="outline"
                      className="rounded-2xl font-bold text-xs h-10 
                      bg-white/70 border-emerald-200 hover:bg-white 
                      transition-all shadow-sm relative"
                    >
                      <FileText className="w-3.5 h-3.5 mr-1" />
                      Rentenantrag
                      {(profile as any)?.pension_application_generated_at && (
                        <span
                          className="absolute -top-1.5 -right-1.5 
                        w-5 h-5 rounded-full bg-emerald-500 flex 
                        items-center justify-center shadow-md"
                        >
                          <Check className="w-3 h-3 text-white" strokeWidth={3} />
                        </span>
                      )}
                    </Button>
                    <Button
                      onClick={() => navigate("/budget-wizard")}
                      className="rounded-2xl font-bold text-xs h-10 
                      bg-emerald-600 hover:bg-emerald-700 shadow-md 
                      shadow-emerald-200"
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1" />
                      Neu berechnen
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
}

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
    <div className="w-2 h-2 rounded-full bg-current opacity-40 mt-1.5 shrink-0" />
    <div>
      <p className="font-black text-sm mb-1">{title}</p>
      <p className="text-xs opacity-80 leading-relaxed">{desc}</p>
    </div>
  </div>
);
