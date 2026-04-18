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

const fireConfetti = () => {
  confetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.6 },
    colors: ["#34d399", "#0ea5e9", "#fcd34d"],
  });
};

const WelcomeWizard = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [saving, setSaving] = useState(false);

  const showPflegedienstAmountStep = answers.uses_pflegedienst === true;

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
        knows_kurzzeitpflege_transfer: answers.knows_kurzzeitpflege_transfer ?? false,
        uses_pflegedienst: answers.uses_pflegedienst ?? false,
        pflegedienst_sachleistung_monthly: answers.uses_pflegedienst
          ? Math.max(0, Number(answers.pflegedienst_sachleistung_monthly ?? 0))
          : 0,
        smart_trade_willing: answers.smart_trade_willing ?? false,
        works_under_30h: answers.works_under_30h ?? false,
        budget_boost_active: true,
      })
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

  type StepId =
    | "care_level"
    | "entlastung"
    | "vp"
    | "kurzzeit"
    | "pflegedienst"
    | "pflegedienst_amount"
    | "smart_trade"
    | "rente";

  const stepOrder: StepId[] = [
    "care_level",
    "entlastung",
    "vp",
    "kurzzeit",
    "pflegedienst",
    ...(showPflegedienstAmountStep ? (["pflegedienst_amount"] as StepId[]) : []),
    "smart_trade",
    "rente",
  ];

  const currentStepId = stepOrder[Math.min(step, stepOrder.length - 1)];
  const isLastStep = step >= stepOrder.length - 1;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-sky-50 to-emerald-50 px-4 py-6">
      <div className="max-w-xl mx-auto">
        {/* Header */}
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

        {/* Disclaimer */}
        <div className="mb-4 p-3 rounded-2xl bg-white/70 backdrop-blur border border-slate-200 flex items-start gap-2">
          <span className="text-base leading-none mt-0.5">🔒</span>
          <p className="text-[11px] text-slate-600 leading-snug">
            <strong className="font-bold text-slate-700">Unverbindliche Simulation</strong> auf Basis deiner Angaben.
            Die finale Prüfung obliegt deiner Pflegekasse. inkludly bietet keine Rechtsberatung.
          </p>
        </div>

        {/* Progress */}
        <div className="h-2 bg-white/60 rounded-full overflow-hidden mb-6">
          <motion.div
            className="h-full bg-gradient-to-r from-emerald-400 to-sky-400"
            initial={{ width: 0 }}
            animate={{
              width: `${((step + 1) / stepOrder.length) * 100}%`,
            }}
            transition={{ duration: 0.4 }}
          />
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
            {/* STEP: Pflegegrad */}
            {currentStepId === "care_level" && (
              <StepCard title="Welchen Pflegegrad hat dein Kind?" subtitle="Hiervon hängt fast alles ab.">
                <div className="grid grid-cols-2 gap-3">
                  {([2, 3, 4, 5] as Pflegegrad[]).map((pg) => (
                    <button
                      key={pg}
                      onClick={() => handleAnswer({ care_level: pg })}
                      className={`p-5 rounded-3xl border-2 text-left transition-all hover:scale-[1.02] active:scale-[0.98] ${
                        answers.care_level === pg
                          ? "border-emerald-500 bg-emerald-50"
                          : "border-white bg-white/70 hover:border-emerald-200"
                      }`}
                    >
                      <p className="text-2xl font-black text-slate-800">PG {pg}</p>
                      <p className="text-xs font-bold text-slate-500 mt-1">
                        {formatEuro(CARE_BUDGETS_2026[pg].pflegegeld)} Cash/Monat
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatEuro(CARE_BUDGETS_2026[pg].sachleistung)} Sachleistung
                      </p>
                    </button>
                  ))}
                </div>
              </StepCard>
            )}

            {/* STEP: Entlastungsbetrag */}
            {currentStepId === "entlastung" && (
              <StepCard
                title="Nutzt du die 125 € monatlich schon?"
                subtitle="Falls nicht: Da liegen 1.500 € im Jahr für dich rum!"
              >
                <ChoiceList
                  options={[
                    { value: "yes", label: "Ja, voll im Einsatz", icon: "✅" },
                    {
                      value: "partially",
                      label: "Nur ab und zu",
                      icon: "🤔",
                    },
                    {
                      value: "no",
                      label: "Nope – kannte ich nicht",
                      icon: "❌",
                    },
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
              </StepCard>
            )}

            {/* STEP: Verhinderungspflege */}
            {currentStepId === "vp" && (
              <StepCard
                title="Hast du die Verhinderungspflege dieses Jahr schon genutzt?"
                subtitle="Du hast bis zu 2.886 € pro Jahr für Ersatzpflege — z.B. wenn du krank bist oder einfach mal Pause brauchst."
              >
                <YesNo
                  selected={answers.plans_verhinderungspflege}
                  yesLabel="Ja, schon genutzt"
                  noLabel="Noch nicht"
                  yesIcon="✅"
                  noIcon="🎁"
                  onSelect={(b) => handleAnswer({ plans_verhinderungspflege: b })}
                />
              </StepCard>
            )}

            {/* STEP: Kurzzeitpflege-Transfer */}
            {currentStepId === "kurzzeit" && (
              <StepCard
                title="Dein 1.032 € Sitter-Bonus"
                subtitle="Du hast bei der Kasse ein Budget für ein Pflegeheim, das du wahrscheinlich nie nutzt. Wir lassen dieses Geld nicht verfallen, sondern holen es für deine Babysitter zu Hause ab. So wächst dein Budget von 1.854 € auf bis zu 2.886 € pro Jahr — es ist dein Geld, das du sonst verschenken würdest."
              >
                <YesNo
                  selected={answers.knows_kurzzeitpflege_transfer}
                  yesLabel="Mehr erfahren"
                  noLabel="Ja, Bonus aktivieren!"
                  yesIcon="ℹ️"
                  noIcon="🎁"
                  onSelect={(b) =>
                    handleAnswer(
                      { knows_kurzzeitpflege_transfer: b },
                      b === false
                        ? {
                            emoji: "🎁",
                            title: "Bonus aktiviert!",
                            subtitle: "+1.032 € extra für deine Sitter — dein Budget wächst auf bis zu 2.886 €/Jahr.",
                          }
                        : undefined,
                    )
                  }
                />
              </StepCard>
            )}

            {/* STEP: Pflegedienst Ja/Nein */}
            {currentStepId === "pflegedienst" && (
              <StepCard
                title="Kommt bei euch ein Pflegedienst regelmäßig vorbei?"
                subtitle="Falls nein, schlummert da richtig viel Geld – das wir für dich aufwecken können."
              >
                <YesNo
                  selected={answers.uses_pflegedienst}
                  onSelect={(b) => {
                    const patch: Answers = { uses_pflegedienst: b };
                    if (b === false) patch.pflegedienst_sachleistung_monthly = 0;
                    handleAnswer(
                      patch,
                      b === false
                        ? {
                            emoji: "🔓",
                            title: "Mehr Budget für dich!",
                            subtitle:
                              "Dein ungenutztes Sachleistungsbudget steht jetzt vollständig für Sitter zur Verfügung.",
                          }
                        : undefined,
                    );
                  }}
                />
              </StepCard>
            )}

            {/* STEP: Pflegedienst Betrag */}
            {currentStepId === "pflegedienst_amount" && (
              <StepCard
                title="Wie hoch ist dein monatlicher Sachleistungs-Wert vom Pflegedienst?"
                subtitle="Schätze ruhig — du findest den Betrag auf deiner letzten Pflegekassen-Abrechnung."
              >
                <PflegedienstAmountInput
                  value={answers.pflegedienst_sachleistung_monthly}
                  carePflegegrad={(answers.care_level ?? 3) as Pflegegrad}
                  onChange={(v) => update({ pflegedienst_sachleistung_monthly: v })}
                  onConfirm={() => next()}
                />
              </StepCard>
            )}

            {/* STEP: Smart Trade */}
            {currentStepId === "smart_trade" && (
              <StepCard
                title="Tauschst du 100 € Bargeld gegen einen 250 €-Sitter-Gutschein?"
                subtitle="Klingt erst komisch, ist aber ein Mega-Deal: Du bekommst 2,5x mehr Hilfe für dein Geld."
              >
                <YesNo
                  selected={answers.smart_trade_willing}
                  onSelect={(b) => handleAnswer({ smart_trade_willing: b })}
                />
              </StepCard>
            )}

            {/* STEP: Rente */}
            {currentStepId === "rente" && (
              <StepCard
                title="Arbeitest du weniger als 30 h die Woche?"
                subtitle="Dann lass die Kasse gefälligst deine Rente mitbezahlen! Pflegende Eltern haben Anspruch auf Rentenbeiträge – wir checken das für dich."
              >
                <YesNo
                  selected={answers.works_under_30h}
                  onSelect={(b) =>
                    handleAnswer(
                      { works_under_30h: b },
                      b === true
                        ? {
                            emoji: "✨",
                            title: "Bäm! Deine Rente wird mitbezahlt!",
                            subtitle: "Eine Sorge weniger für später.",
                          }
                        : undefined,
                    )
                  }
                />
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
            className="mt-6 p-5 rounded-3xl bg-white/80 backdrop-blur border-2 border-emerald-100"
          >
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Dein voraussichtliches Potenzial
            </p>
            <p className="text-3xl font-black text-emerald-600 mt-1">{formatEuro(breakdown.total)}</p>
            <p className="text-xs text-slate-500 mt-1">jährlich an möglichen Budgets · unverbindliche Simulation</p>

            {breakdown.rente === 1 && (
              <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 leading-snug flex items-center gap-2">
                <span>✓</span>
                <span>
                  <strong>Rentenversicherungsanspruch vorhanden.</strong> Durch deine Pflegetätigkeit werden
                  Rentenbeiträge für dich abgeführt.
                </span>
              </div>
            )}

            {breakdown.combinationActive && (
              <div className="mt-3 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-snug">
                ℹ️ Dein Pflegedienst (~
                {formatEuro(breakdown.sachleistungUsedMonthly)}/Mon) reduziert dein Bar-Pflegegeld auf ~
                {formatEuro(breakdown.pflegegeldMonthly)}/Mon (Kombinationsleistung § 38 SGB XI).
              </div>
            )}

            <Button
              onClick={handleFinish}
              disabled={saving}
              className="w-full mt-4 bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-600 hover:to-sky-600 text-white font-black rounded-2xl h-12"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Check className="w-4 h-4" /> Speichern & weiter
                </>
              )}
            </Button>
          </motion.div>
        )}
      </div>

      {/* Celebration overlay */}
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
              className="bg-white rounded-[2.5rem] p-8 text-center max-w-sm shadow-2xl"
            >
              <div className="text-6xl mb-3">{celebration.emoji}</div>
              <h3 className="text-xl font-black text-slate-800">{celebration.title}</h3>
              <p className="text-sm text-slate-500 mt-2 font-medium">{celebration.subtitle}</p>
              <div className="mt-4 flex items-center justify-center gap-1.5 text-emerald-600 text-xs font-bold">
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
  <div className="bg-white/70 backdrop-blur rounded-[2rem] p-6 border-2 border-white">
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
        className={`w-full p-4 rounded-2xl border-2 text-left flex items-center gap-3 transition-all hover:scale-[1.01] active:scale-[0.99] ${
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
        className={`p-5 rounded-3xl border-2 transition-all hover:scale-[1.02] active:scale-[0.98] ${
          selected === o.val ? "border-emerald-500 bg-emerald-50" : "border-white bg-white/70 hover:border-emerald-200"
        }`}
      >
        <div className="text-3xl mb-1">{o.icon}</div>
        <p className="font-black text-slate-700 text-sm">{o.label}</p>
      </button>
    ))}
  </div>
);

const PflegedienstAmountInput = ({
  value,
  carePflegegrad,
  onChange,
  onConfirm,
}: {
  value?: number;
  carePflegegrad: Pflegegrad;
  onChange: (v: number) => void;
  onConfirm: () => void;
}) => {
  const max = CARE_BUDGETS_2026[carePflegegrad].sachleistung;
  const presets = [0, 200, 400, 600, 800, Math.round(max)];
  const current = Math.max(0, Number(value ?? 0));
  return (
    <div className="space-y-4">
      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-snug">
        ℹ️ Dieser Betrag wird auf dein Bar-Pflegegeld angerechnet (Kombinationsleistung § 38 SGB XI). Volle Sachleistung
        PG
        {carePflegegrad}: {formatEuro(max)}/Monat.
      </div>
      <div className="grid grid-cols-3 gap-2">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            className={`p-3 rounded-2xl border-2 text-sm font-black transition-all ${
              current === p
                ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                : "border-white bg-white/70 text-slate-600 hover:border-emerald-200"
            }`}
          >
            {p === 0 ? "0 €" : formatEuro(p)}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2 bg-white/70 rounded-2xl border-2 border-white p-3">
        <span className="text-xs font-bold text-slate-500">Eigener Wert</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={max}
          value={current || ""}
          onChange={(e) => onChange(Math.max(0, Math.min(max, Number(e.target.value) || 0)))}
          className="flex-1 bg-transparent outline-none text-right font-black text-slate-800"
          placeholder="0"
        />
        <span className="text-xs font-bold text-slate-500">€/Mon</span>
      </div>
      <button
        type="button"
        onClick={onConfirm}
        className="w-full p-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-black hover:from-emerald-600 hover:to-sky-600 transition-all"
      >
        Weiter →
      </button>
    </div>
  );
};

export default WelcomeWizard;
