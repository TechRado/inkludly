import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  ArrowLeft,
  Check,
  Sparkles,
  Loader2,
  Lock,
  Wallet,
  Baby,
  Star,
  Heart,
  Home,
  Leaf,
  Car,
  Info,
  Gift,
  CheckCircle,
  Circle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  GEMEINSAMER_JAHRESBETRAG,
  ENTLASTUNGSBETRAG_MONTHLY,
  type Pflegegrad,
  type WizardAnswers,
  calculateBudget,
  formatEuro,
} from "@/lib/careBudgets2026";
import { isFeatureEnabled } from "@/lib/featureFlags";
import { BudgetRulesPendingNotice } from "@/components/BudgetRulesPendingNotice";
import {
  ENTLASTUNG_JAHRES_TITEL,
  ENTLASTUNG_MONATSTEXT,
  ENTLASTUNG_STEP_LABEL,
  SITTER_ANERKENNUNG_DEIN,
  SITTER_ANERKENNUNG_EIN,
  VP_OHNE_BETRAG_HINWEIS,
} from "@/content/entlastung45b";

type Answers = Partial<WizardAnswers>;

interface Celebration {
  icon: React.ReactNode;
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

const STEP_LABELS: { id: string; label: string; icon: React.ReactNode }[] = [
  { id: "care_level", label: "Pflegegrad", icon: <Heart className="w-3 h-3" /> },
  { id: "entlastung", label: ENTLASTUNG_STEP_LABEL, icon: <Wallet className="w-3 h-3" /> },
  { id: "vp", label: "Sitter-Budget", icon: <Baby className="w-3 h-3" /> },
  { id: "rente", label: "Rente", icon: <Star className="w-3 h-3" /> },
];

const WelcomeWizard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [saving, setSaving] = useState(false);

  const rulesApproved = isFeatureEnabled("calculatorRules2027Approved");

  const triggerCelebration = (c: Celebration) => {
    if (!rulesApproved) return;
    fireConfetti();
    setCelebration(c);
    setTimeout(() => setCelebration(null), 2400);
  };

  const update = (patch: Answers) => setAnswers((prev) => ({ ...prev, ...patch }));

  const next = () => setStep((s) => Math.min(s + 1, stepOrder.length - 1));
  const prev = () => setStep((s) => Math.max(s - 1, 0));

  const handleAnswer = (patch: Answers, celebrate?: Celebration) => {
    update(patch);
    const showCelebration = Boolean(celebrate) && rulesApproved;
    if (showCelebration && celebrate) triggerCelebration(celebrate);
    setTimeout(next, showCelebration ? 1800 : 280);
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
      } as any)
      .eq("user_id", user.id);

    if (error) {
      toast.error("Fehler: " + error.message);
      setSaving(false);
      return;
    }
    toast.success("Budget-Check abgeschlossen!");
    if (rulesApproved) fireConfetti();
    setTimeout(() => navigate("/dashboard"), 600);
  };

  const breakdown = calculateBudget(answers);

  type StepId = "care_level" | "entlastung" | "vp" | "rente";
  const stepOrder: StepId[] = ["care_level", "entlastung", "vp", "rente"];
  const currentStepId = stepOrder[Math.min(step, stepOrder.length - 1)];
  const isLastStep = step >= stepOrder.length - 1;
  const jahresMax = JAHRES_MAXIMUM;
  const stepLabels = STEP_LABELS.map((entry) =>
    entry.id === "entlastung" && !rulesApproved ? { ...entry, label: "Entlastung" } : entry,
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-sky-50 to-emerald-50 px-4 py-6">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={() => (step === 0 ? navigate("/dashboard") : prev())}
            className="p-3 -ml-2 rounded-full hover:bg-white/60 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <p className="text-xs font-bold text-slate-500">
            Schritt {step + 1} von {stepOrder.length}
          </p>
          <div className="w-9" />
        </div>

        {/* Step-Chips */}
        <div className="flex items-center gap-1 mb-4 overflow-x-auto pb-1">
          {stepLabels.map((s, i) => (
            <div
              key={s.id}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                i === step
                  ? "bg-emerald-500 text-white"
                  : i < step
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-white/60 text-slate-500"
              }`}
            >
              {s.icon}
              <span>{s.label}</span>
              {i < step && <Check className="w-2.5 h-2.5" />}
            </div>
          ))}
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 bg-white/60 rounded-full overflow-hidden mb-6">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-400 to-sky-400"
            initial={{ width: 0 }}
            animate={{ width: `${((step + 1) / stepOrder.length) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>

        {/* Disclaimer */}
        <div className="mb-4 p-3 rounded-2xl bg-white/70 backdrop-blur border border-slate-200 flex items-start gap-2">
          <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-600 leading-snug">
            <strong className="font-bold text-slate-700">Unverbindliche Simulation</strong> — finale Prüfung durch deine
            Pflegekasse. Keine Rechtsberatung.
          </p>
        </div>

        {/* Steps */}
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
                      className={`p-5 rounded-pill border-2 text-left transition-all hover:scale-[1.02] active:scale-[0.98] ${
                        answers.care_level === pg
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-white bg-white/70 hover:border-emerald-200"
                      }`}
                    >
                      <p className="text-2xl font-bold text-slate-800">PG {pg}</p>
                      {rulesApproved && (
                        <>
                          <p className="text-xs font-bold text-emerald-600 mt-1">Bis zu {formatEuro(jahresMax)} / Jahr</p>
                          <div className="mt-1.5 space-y-0.5">
                            <p className="text-xs text-slate-500">Sitter: {formatEuro(GEMEINSAMER_JAHRESBETRAG)}</p>
                            <p className="text-xs text-slate-500">
                              Entlastung: {formatEuro(ENTLASTUNGSBETRAG_MONTHLY * 12)}
                            </p>
                          </div>
                        </>
                      )}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500 text-center mt-3">
                  Das Jahresbudget gilt für alle Pflegegrade gleich.
                </p>
              </StepCard>
            )}

            {/* STEP 2: Entlastungsbetrag */}
            {currentStepId === "entlastung" && (
              <div className="space-y-4">
                <div className="bg-white/80 backdrop-blur rounded-pill p-6 border-2 border-white">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-100 flex items-center justify-center shrink-0">
                      <Wallet className="w-6 h-6 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase text-emerald-700 tracking-widest">§ 45b SGB XI</p>
                      <h2 className="text-xl font-bold text-slate-800 leading-tight">Dein Entlastungsbetrag</h2>
                    </div>
                  </div>
                  {rulesApproved && (
                    <p className="text-sm text-slate-600 leading-relaxed">{ENTLASTUNG_MONATSTEXT}</p>
                  )}

                  <div className="mt-4 space-y-2">
                    <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">
                      Wofür kannst du es nutzen?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          icon: <Home className="w-4 h-4 text-slate-500" />,
                          label: "Haushaltshilfe",
                          hint: "Putzen, Einkaufen",
                        },
                        {
                          icon: <Baby className="w-4 h-4 text-emerald-500" />,
                          label: "Betreuung",
                          hint: "Nur anerkannte Angebote",
                        },
                        {
                          icon: <Leaf className="w-4 h-4 text-emerald-500" />,
                          label: "Gartenarbeit",
                          hint: "Rasenmähen etc.",
                        },
                        {
                          icon: <Car className="w-4 h-4 text-slate-500" />,
                          label: "Fahrdienste",
                          hint: "Arzt, Therapie",
                        },
                      ].map((item) => (
                        <div key={item.label} className="flex items-start gap-2 p-3 bg-slate-50/80 rounded-xl">
                          <div className="w-7 h-7 rounded-lg bg-white flex items-center justify-center shrink-0 shadow-sm">
                            {item.icon}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-700">{item.label}</p>
                            <p className="text-xs text-slate-500">{item.hint}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 p-3 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-800 leading-snug">
                      {SITTER_ANERKENNUNG_EIN} inkludly reicht den Betrag nicht ein.
                    </p>
                  </div>
                </div>

                <div className="bg-white/80 backdrop-blur rounded-pill p-6 border-2 border-white">
                  <h3 className="text-base font-bold text-slate-800 mb-1">
                    {rulesApproved ? "Nutzt du die 131 € schon?" : "Nutzt du den Entlastungsbetrag schon?"}
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    Gib an was am ehesten passt — wir optimieren dann dein Budget.
                  </p>
                  <div className="space-y-2">
                    {[
                      {
                        value: "yes",
                        label: "Ja, vollständig",
                        sub: rulesApproved ? "Ich nutze alle 131 € jeden Monat" : "Ich nutze ihn jeden Monat vollständig",
                        color: "border-emerald-200 hover:border-emerald-400",
                        activeColor: "border-emerald-500 bg-emerald-50",
                      },
                      {
                        value: "partially",
                        label: "Nur teilweise",
                        sub: "Manchmal, aber nicht regelmäßig",
                        color: "border-slate-100 hover:border-emerald-200",
                        activeColor: "border-emerald-500 bg-emerald-50",
                      },
                      {
                        value: "no",
                        label: "Noch gar nicht",
                        sub: "Kannte ich nicht oder hab's vergessen",
                        color: "border-slate-100 hover:border-emerald-200",
                        activeColor: "border-emerald-500 bg-emerald-50",
                      },
                    ].map((option) => {
                      const isSelected = answers.uses_entlastungsbetrag === option.value;
                      return (
                        <button
                          key={option.value}
                          onClick={() => {
                            const val = option.value as "yes" | "partially" | "no";
                            handleAnswer(
                              { uses_entlastungsbetrag: val },
                              val === "no"
                                ? {
                                    icon: <Gift className="w-10 h-10 text-emerald-500" />,
                                    title: ENTLASTUNG_JAHRES_TITEL,
                                    subtitle: SITTER_ANERKENNUNG_DEIN,
                                  }
                                : undefined,
                            );
                          }}
                          className={`w-full p-4 rounded-2xl border-2 text-left flex items-center gap-3 transition-all hover:scale-[1.01] active:scale-[0.99] ${
                            isSelected ? option.activeColor : option.color + " bg-white/70"
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-slate-700 text-sm">{option.label}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{option.sub}</p>
                          </div>
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                              <Check className="w-3 h-3 text-white" />
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: Verhinderungspflege */}
            {currentStepId === "vp" && (
              <StepCard
                title="Hast du das Sitter-Budget dieses Jahr schon genutzt?"
                subtitle={
                  rulesApproved
                    ? `Du hast ${formatEuro(GEMEINSAMER_JAHRESBETRAG)} pro Jahr für Sitter, Ersatzpflege oder Kurzzeitpflege — aus einem flexiblen Topf (§ 42a SGB XI).`
                    : VP_OHNE_BETRAG_HINWEIS
                }
              >
                <YesNo
                  selected={answers.plans_verhinderungspflege}
                  yesLabel="Ja, schon genutzt"
                  noLabel="Noch nicht"
                  yesIcon={<CheckCircle className="w-7 h-7 text-emerald-500" />}
                  noIcon={<Circle className="w-7 h-7 text-slate-600" />}
                  onSelect={(b) =>
                    handleAnswer(
                      { plans_verhinderungspflege: b },
                      b === false
                        ? {
                            icon: <Gift className="w-10 h-10 text-emerald-500" />,
                            title: `${formatEuro(GEMEINSAMER_JAHRESBETRAG)} warten auf dich!`,
                            subtitle: "Dein Sitter-Budget ist noch komplett verfügbar.",
                          }
                        : undefined,
                    )
                  }
                />
                <div className="mt-4 p-3 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-sky-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-sky-800 leading-snug">
                    Seit Juli 2025 gibt es nur noch <strong>einen gemeinsamen Topf</strong> für Verhinderungspflege +
                    Kurzzeitpflege. Kein Transfer mehr nötig — einfach flexibel nutzen.
                  </p>
                </div>
              </StepCard>
            )}

            {/* STEP 4: Rente */}
            {currentStepId === "rente" && (
              <StepCard
                title="Arbeitest du weniger als 30 h die Woche?"
                subtitle="Dann kann die Pflegekasse Rentenbeiträge für dich zahlen, wenn die Voraussetzungen erfüllt sind."
              >
                <YesNo
                  selected={answers.works_under_30h}
                  yesIcon={<CheckCircle className="w-7 h-7 text-emerald-500" />}
                  noIcon={<Circle className="w-7 h-7 text-slate-600" />}
                  onSelect={(b) =>
                    handleAnswer(
                      { works_under_30h: b },
                      b === true
                        ? {
                            icon: <Sparkles className="w-10 h-10 text-violet-500" />,
                            title: "Rentenbeiträge möglich",
                            subtitle: "Den Antrag stellst du selbst bei der Pflegekasse.",
                          }
                        : undefined,
                    )
                  }
                />
                <div className="mt-4 p-3 rounded-2xl bg-violet-50 border border-violet-200 flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 text-violet-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-violet-800 leading-snug">
                    Wie hoch die Beiträge sind, hängt vom Pflegegrad und vom Umfang der Pflege ab. Ob du Anspruch
                    hast, entscheidet die Pflegekasse.
                  </p>
                </div>
              </StepCard>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Final CTA */}
        {isLastStep && answers.works_under_30h !== undefined && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mt-6 p-5 rounded-pill bg-white/80 backdrop-blur border-2 border-emerald-100"
            data-testid="wizard-result"
          >
            {rulesApproved ? (
              <>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                  Dein voraussichtliches Jahres-Potenzial
                </p>

                <p className="text-4xl font-bold text-emerald-600 mt-1">{formatEuro(breakdown.total)}</p>
                <p className="text-xs text-slate-500 mt-1">jährlich · unverbindliche Simulation</p>

                <div className="mt-3 space-y-1.5">
                  {breakdown.entlastung > 0 && (
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">Entlastungsbetrag</span>
                      <span className="font-bold text-slate-700">{formatEuro(breakdown.entlastung)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Sitter-Budget § 42a</span>
                    <span className="font-bold text-emerald-700">{formatEuro(breakdown.vp)}</span>
                  </div>
                  <div className="pt-1 border-t border-slate-100 flex justify-between text-xs font-bold">
                    <span className="text-slate-600">Gesamt</span>
                    <span className="text-emerald-600">{formatEuro(breakdown.total)}</span>
                  </div>
                </div>

                {breakdown.rente === 1 && (
                  <div className="mt-3 p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-xs text-violet-800 leading-snug flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                    <span>
                      <strong>Rentenbeiträge möglich.</strong> Frag deine Pflegekasse, ob die Voraussetzungen erfüllt
                      sind.
                    </span>
                  </div>
                )}

                {breakdown.total < jahresMax && (
                  <p className="text-xs text-slate-500 mt-2">Maximum möglich: {formatEuro(jahresMax)} / Jahr</p>
                )}
              </>
            ) : (
              <BudgetRulesPendingNotice />
            )}

            <Button
              onClick={handleFinish}
              disabled={saving}
              className="w-full mt-4 bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white font-bold rounded-[3rem] h-12"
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

      {/* Celebration Modal */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-6"
          >
            <motion.div
              initial={{ scale: 0.7, y: 30 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.7, y: 30 }}
              transition={{ type: "spring", damping: 15 }}
              className="bg-white rounded-pill p-8 text-center max-w-sm shadow-2xl"
            >
              <div className="w-20 h-20 rounded-full bg-emerald-50 flex items-center justify-center mx-auto mb-4">
                {celebration.icon}
              </div>
              <h3 className="text-xl font-bold text-slate-800">{celebration.title}</h3>
              <p className="text-sm text-slate-500 mt-2 font-medium">{celebration.subtitle}</p>
              {rulesApproved && (
                <div className="mt-4 flex items-center justify-center gap-1.5 text-emerald-600 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5" /> Booster aktiviert
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/* ── StepCard ── */
const StepCard = ({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) => (
  <div className="bg-white/70 backdrop-blur rounded-pill p-6 border-2 border-white">
    <h2 className="text-xl font-bold text-slate-800 leading-tight">{title}</h2>
    <p className="text-sm text-slate-500 mt-1 mb-5 font-medium">{subtitle}</p>
    {children}
  </div>
);

/* ── YesNo ── */
const YesNo = ({
  selected,
  onSelect,
  yesLabel = "Ja",
  noLabel = "Nein",
  yesIcon,
  noIcon,
}: {
  selected?: boolean;
  onSelect: (b: boolean) => void;
  yesLabel?: string;
  noLabel?: string;
  yesIcon?: React.ReactNode;
  noIcon?: React.ReactNode;
}) => (
  <div className="grid grid-cols-2 gap-3">
    {[
      { val: true, label: yesLabel, icon: yesIcon },
      { val: false, label: noLabel, icon: noIcon },
    ].map((o) => (
      <button
        key={String(o.val)}
        onClick={() => onSelect(o.val)}
        className={`p-5 rounded-pill border-2 transition-all hover:scale-[1.02] active:scale-[0.98] ${
          selected === o.val ? "border-emerald-500 bg-emerald-50" : "border-white bg-white/70 hover:border-emerald-200"
        }`}
      >
        {o.icon && (
          <div className="w-12 h-12 rounded-2xl bg-white/80 flex items-center justify-center mx-auto mb-3 shadow-sm">
            {o.icon}
          </div>
        )}
        <p className="font-bold text-slate-700 text-sm">{o.label}</p>
      </button>
    ))}
  </div>
);

export default WelcomeWizard;
