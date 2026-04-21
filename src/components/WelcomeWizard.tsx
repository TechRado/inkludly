import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { ArrowLeft, Check, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  CARE_BUDGETS_2026,
  GEMEINSAMER_JAHRESBETRAG,
  ENTLASTUNGSBETRAG_MONTHLY,
  OPTIMIZED_THRESHOLD,
  type Pflegegrad,
  type WizardAnswers,
  calculateBudget,
  formatEuro,
} from "@/lib/careBudgets2026";

type Answers = Partial<WizardAnswers>;

interface Celebration {
  emoji: string;
  title: string;
  subtitle: string;
}

const JAHRES_MAXIMUM = GEMEINSAMER_JAHRESBETRAG + ENTLASTUNGSBETRAG_MONTHLY * 12;

const fireConfetti = () => {
  confetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.6 },
    colors: ["#34d399", "#0ea5e9", "#fcd34d"],
  });
};

// Step-Vorschau damit Eltern wissen was kommt
const STEP_LABELS = [
  { id: "care_level", label: "Pflegegrad", icon: "🏥" },
  { id: "entlastung", label: "125 € Bonus", icon: "💰" },
  { id: "vp", label: "Sitter-Budget", icon: "👶" },
  { id: "rente", label: "Rente", icon: "✨" },
];

const WelcomeWizard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [saving, setSaving] = useState(false);

  const triggerCelebration = (c: Celebration) => {
    fireConfetti();
    setCelebration(c);
    setTimeout(() => setCelebration(null), 2400);
  };

  const update = (patch: Answers) => setAnswers((prev) => ({ ...prev, ...patch }));

  const next = () => setStep((s) => Math.min(s + 1, stepOrder.length - 1));
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const handleAnswer = (patch: Answers, celebrate?: Celebration) => {
    update(patch);
    if (celebrate) triggerCelebration(celebrate);
    setTimeout(next, celebrate ? 1800 : 280);
  };

  const handleFinish = async () => {
    if (!user || !profile) {
      toast.error("Bitte melde dich an");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        wizard_completed: true,
        care_level: answers.care_level,
        uses_entlastungsbetrag: answers.uses_entlastungsbetrag ?? "no",
        plans_verhinderungspflege: answers.plans_verhinderungspflege ?? false,
        works_under_30h: answers.works_under_30h ?? false,
        // Legacy fields — keep for DB compatibility
        uses_pflegedienst: false,
        pflegedienst_sachleistung_monthly: 0,
        smart_trade_willing: false,
        knows_kurzzeitpflege_transfer: true,
        budget_boost_active: true,
      } as any)
      .eq("user_id", user.id);

    if (error) {
      toast.error("Fehler: " + error.message);
      setSaving(false);
      return;
    }
    toast.success("Budget-Check abgeschlossen!");
    fireConfetti();
    setTimeout(() => navigate("/dashboard"), 600);
  };

  const breakdown = calculateBudget(answers);

  type StepId = "care_level" | "entlastung" | "vp" | "rente";
  const stepOrder: StepId[] = ["care_level", "entlastung", "vp", "rente"];
  const currentStepId = stepOrder[Math.min(step, stepOrder.length - 1)];
  const isLastStep = step >= stepOrder.length - 1;

  // Jahresbudget für PG-Karten
  const jahresMax = JAHRES_MAXIMUM;

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-emerald-50 
    via-sky-50 to-emerald-50 px-4 py-6"
    >
      <div className="max-w-xl mx-auto">
        {/* ── HEADER ── */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => (step === 0 ? navigate("/dashboard") : prev())}
            className="p-2 -ml-2 rounded-full hover:bg-white/60"
          >
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <p className="text-xs font-bold text-slate-500">
            Schritt {step + 1} von {stepOrder.length}
          </p>
          <div className="w-9" />
        </div>

        {/* ── STEP-VORSCHAU ── */}
        <div className="flex items-center gap-1 mb-4 overflow-x-auto pb-1">
          {STEP_LABELS.map((s, i) => (
            <div
              key={s.id}
              className={`flex items-center gap-1 px-2.5 py-1.5 
              rounded-xl text-[10px] font-bold transition-all shrink-0 ${
                i === step
                  ? "bg-emerald-500 text-white"
                  : i < step
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-white/60 text-slate-400"
              }`}
            >
              <span>{s.icon}</span>
              <span>{s.label}</span>
              {i < step && <span>✓</span>}
            </div>
          ))}
        </div>

        {/* ── PROGRESS ── */}
        <div className="h-1.5 bg-white/60 rounded-full overflow-hidden mb-6">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-400 to-sky-400"
            initial={{ width: 0 }}
            animate={{ width: `${((step + 1) / stepOrder.length) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>

        {/* ── DISCLAIMER ── */}
        <div
          className="mb-4 p-3 rounded-2xl bg-white/70 backdrop-blur 
        border border-slate-200 flex items-start gap-2"
        >
          <span className="text-base leading-none mt-0.5">🔒</span>
          <p className="text-[11px] text-slate-600 leading-snug">
            <strong className="font-bold text-slate-700">Unverbindliche Simulation</strong> — finale Prüfung durch deine
            Pflegekasse. Keine Rechtsberatung.
          </p>
        </div>

        {/* ── STEPS ── */}
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.28 }}
          >
            {/* STEP 1: Pflegegrad */}
            {currentStepId === "care_level" && (
              <StepCard title="Welchen Pflegegrad hat dein Kind?" subtitle="Hiervon hängt dein Budget ab.">
                <div className="grid grid-cols-2 gap-3">
                  {([2, 3, 4, 5] as Pflegegrad[]).map((pg) => (
                    <button
                      key={pg}
                      onClick={() => handleAnswer({ care_level: pg })}
                      className={`p-5 rounded-3xl border-2 text-left 
                      transition-all hover:scale-[1.02] active:scale-[0.98] ${
                        answers.care_level === pg
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-white bg-white/70 hover:border-emerald-200"
                      }`}
                    >
                      <p className="text-2xl font-black text-slate-800">PG {pg}</p>
                      {/* Jahres-Sitter-Budget statt Monatswerte */}
                      <p className="text-xs font-black text-emerald-600 mt-1">Bis zu {formatEuro(jahresMax)} / Jahr</p>
                      <div className="mt-1.5 space-y-0.5">
                        <p className="text-[10px] text-slate-400">Sitter: {formatEuro(GEMEINSAMER_JAHRESBETRAG)}</p>
                        <p className="text-[10px] text-slate-400">
                          Entlastung: {formatEuro(ENTLASTUNGSBETRAG_MONTHLY * 12)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 text-center mt-3">
                  Das Jahresbudget gilt für alle Pflegegrade gleich.
                </p>
              </StepCard>
            )}

            {/* STEP 2: Entlastungsbetrag */}
            {currentStepId === "entlastung" && (
              <StepCard
                title="Nutzt du die 125 € monatlich schon?"
                subtitle="Falls nicht: Da liegen 1.500 € im Jahr für dich rum!"
              >
                <ChoiceList
                  options={[
                    { value: "yes", label: "Ja, voll im Einsatz", icon: "✅" },
                    { value: "partially", label: "Nur ab und zu", icon: "🤔" },
                    { value: "no", label: "Nope – kannte ich nicht", icon: "❌" },
                  ]}
                  selected={answers.uses_entlastungsbetrag}
                  onSelect={(v) => {
                    const val = v as "yes" | "partially" | "no";
                    handleAnswer(
                      { uses_entlastungsbetrag: val },
                      val === "no"
                        ? {
                            emoji: "🎁",
                            title: "1.500 € pro Jahr gesichert!",
                            subtitle: "Das war einfach, oder?",
                          }
                        : undefined,
                    );
                  }}
                />
                {/* Info-Box */}
                <div
                  className="mt-4 p-3 rounded-2xl bg-emerald-50 
                border border-emerald-200"
                >
                  <p className="text-[11px] text-emerald-800 leading-snug">
                    💡 Der <strong>Entlastungsbetrag (§ 45b SGB XI)</strong> sind 125 € pro Monat — für Putzhilfe,
                    Einkaufshilfe, oder Betreuung. Wird von vielen Familien nicht genutzt.
                  </p>
                </div>
              </StepCard>
            )}

            {/* STEP 3: Verhinderungspflege */}
            {currentStepId === "vp" && (
              <StepCard
                title="Hast du das Sitter-Budget dieses Jahr schon genutzt?"
                subtitle={`Du hast ${formatEuro(GEMEINSAMER_JAHRESBETRAG)} pro Jahr für Sitter, Ersatzpflege oder Kurzzeitpflege — aus einem flexiblen Topf (§ 42a SGB XI).`}
              >
                <YesNo
                  selected={answers.plans_verhinderungspflege}
                  yesLabel="Ja, schon genutzt"
                  noLabel="Noch nicht"
                  yesIcon="✅"
                  noIcon="🎁"
                  onSelect={(b) =>
                    handleAnswer(
                      { plans_verhinderungspflege: b },
                      b === false
                        ? {
                            emoji: "🎁",
                            title: `${formatEuro(GEMEINSAMER_JAHRESBETRAG)} warten auf dich!`,
                            subtitle: "Dein Sitter-Budget ist noch komplett verfügbar.",
                          }
                        : undefined,
                    )
                  }
                />
                {/* Erklärungs-Box */}
                <div
                  className="mt-4 p-3 rounded-2xl bg-sky-50 
                border border-sky-200"
                >
                  <p className="text-[11px] text-sky-800 leading-snug">
                    💡 Seit Juli 2025 gibt es nur noch <strong>einen gemeinsamen Topf</strong> für Verhinderungspflege +
                    Kurzzeitpflege. Kein Transfer mehr nötig — einfach flexibel nutzen.
                  </p>
                </div>
              </StepCard>
            )}

            {/* STEP 4: Rente */}
            {currentStepId === "rente" && (
              <StepCard
                title="Arbeitest du weniger als 30 h die Woche?"
                subtitle="Dann zahlt die Pflegekasse Rentenbeiträge für dich — so als hättest du einen Job."
              >
                <YesNo
                  selected={answers.works_under_30h}
                  onSelect={(b) =>
                    handleAnswer(
                      { works_under_30h: b },
                      b === true
                        ? {
                            emoji: "✨",
                            title: "Rente wird mitbezahlt!",
                            subtitle: "Eine Sorge weniger für später.",
                          }
                        : undefined,
                    )
                  }
                />
                {/* Renten-Info */}
                <div
                  className="mt-4 p-3 rounded-2xl bg-violet-50 
                border border-violet-200"
                >
                  <p className="text-[11px] text-violet-800 leading-snug">
                    💡 Je nach Pflegegrad zahlt die Kasse <strong>139–736 € Rentenbeiträge pro Monat</strong> für dich.
                    Das kann deine spätere Rente um mehrere Rentenpunkte erhöhen.
                  </p>
                </div>
              </StepCard>
            )}
          </motion.div>
        </AnimatePresence>

        {/* ── FINAL CTA ── */}
        {isLastStep && answers.works_under_30h !== undefined && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-6 p-5 rounded-3xl bg-white/80 backdrop-blur 
            border-2 border-emerald-100"
          >
            <p
              className="text-xs font-bold text-slate-500 uppercase 
            tracking-wider"
            >
              Dein voraussichtliches Jahres-Potenzial
            </p>

            {/* Haupt-Zahl */}
            <p className="text-4xl font-black text-emerald-600 mt-1">{formatEuro(breakdown.total)}</p>
            <p className="text-xs text-slate-500 mt-1">jährlich · unverbindliche Simulation</p>

            {/* Aufschlüsselung */}
            <div className="mt-3 space-y-1.5">
              {breakdown.entlastung > 0 && (
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-500">Entlastungsbetrag</span>
                  <span className="font-bold text-slate-700">{formatEuro(breakdown.entlastung)}</span>
                </div>
              )}
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Sitter-Budget § 42a</span>
                <span className="font-bold text-emerald-700">{formatEuro(breakdown.vp)}</span>
              </div>
              <div
                className="pt-1 border-t border-slate-100 flex 
              justify-between text-xs font-black"
              >
                <span className="text-slate-600">Gesamt</span>
                <span className="text-emerald-600">{formatEuro(breakdown.total)}</span>
              </div>
            </div>

            {/* Renten-Badge */}
            {breakdown.rente === 1 && (
              <div
                className="mt-3 p-2.5 rounded-xl bg-violet-50 
              border border-violet-200 text-[11px] text-violet-800 
              leading-snug flex items-center gap-2"
              >
                <span>✓</span>
                <span>
                  <strong>Rentenversicherungsanspruch vorhanden.</strong> Die Pflegekasse zahlt Rentenbeiträge für dich.
                </span>
              </div>
            )}

            {/* Maximum-Hinweis */}
            {breakdown.total < jahresMax && (
              <p className="text-[10px] text-slate-400 mt-2">Maximum möglich: {formatEuro(jahresMax)} / Jahr</p>
            )}

            <Button
              onClick={handleFinish}
              disabled={saving}
              className="w-full mt-4 bg-gradient-to-r from-emerald-500 
              to-sky-500 hover:from-emerald-600 hover:to-sky-600 
              text-white font-black rounded-2xl h-12"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4 mr-1" />
                  Speichern & zum Dashboard
                </>
              )}
            </Button>
          </motion.div>
        )}
      </div>

      {/* ── CELEBRATION ── */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center 
            bg-black/40 backdrop-blur-sm px-6"
          >
            <motion.div
              initial={{ scale: 0.7, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.7, y: 30 }}
              transition={{ type: "spring", damping: 15 }}
              className="bg-white rounded-[2.5rem] p-8 text-center 
              max-w-sm shadow-2xl"
            >
              <div className="text-6xl mb-3">{celebration.emoji}</div>
              <h3 className="text-xl font-black text-slate-800">{celebration.title}</h3>
              <p className="text-sm text-slate-500 mt-2 font-medium">{celebration.subtitle}</p>
              <div
                className="mt-4 flex items-center justify-center 
              gap-1.5 text-emerald-600 text-xs font-bold"
              >
                <Sparkles className="w-3.5 h-3.5" /> Booster aktiviert
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const StepCard = ({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) => (
  <div
    className="bg-white/70 backdrop-blur rounded-[2rem] p-6 
  border-2 border-white"
  >
    <h2 className="text-xl font-black text-slate-800 leading-tight">{title}</h2>
    <p className="text-sm text-slate-500 mt-1 mb-5 font-medium">{subtitle}</p>
    {children}
  </div>
);

const ChoiceList = ({
  options,
  selected,
  onSelect,
}: {
  options: { value: string; label: string; icon: string }[];
  selected?: string;
  onSelect: (v: string) => void;
}) => (
  <div className="space-y-2">
    {options.map((o) => (
      <button
        key={o.value}
        onClick={() => onSelect(o.value)}
        className={`w-full p-4 rounded-2xl border-2 text-left 
        flex items-center gap-3 transition-all 
        hover:scale-[1.01] active:scale-[0.99] ${
          selected === o.value
            ? "border-emerald-500 bg-emerald-50"
            : "border-white bg-white/70 hover:border-emerald-200"
        }`}
      >
        <span className="text-2xl">{o.icon}</span>
        <span className="font-bold text-slate-700">{o.label}</span>
      </button>
    ))}
  </div>
);

const YesNo = ({
  selected,
  onSelect,
  yesLabel = "Ja",
  noLabel = "Nein",
  yesIcon = "✅",
  noIcon = "❌",
}: {
  selected?: boolean;
  onSelect: (b: boolean) => void;
  yesLabel?: string;
  noLabel?: string;
  yesIcon?: string;
  noIcon?: string;
}) => (
  <div className="grid grid-cols-2 gap-3">
    {[
      { val: true, label: yesLabel, icon: yesIcon },
      { val: false, label: noLabel, icon: noIcon },
    ].map((o) => (
      <button
        key={String(o.val)}
        onClick={() => onSelect(o.val)}
        className={`p-5 rounded-3xl border-2 transition-all 
        hover:scale-[1.02] active:scale-[0.98] ${
          selected === o.val ? "border-emerald-500 bg-emerald-50" : "border-white bg-white/70 hover:border-emerald-200"
        }`}
      >
        <div className="text-3xl mb-1">{o.icon}</div>
        <p className="font-black text-slate-700 text-sm">{o.label}</p>
      </button>
    ))}
  </div>
);

export default WelcomeWizard;
