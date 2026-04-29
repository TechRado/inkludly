import { Check, ListChecks, FileSignature, Archive } from "lucide-react";
import { motion } from "framer-motion";

export type BillingStepKey = "track" | "submit" | "history";

interface Step {
  key: BillingStepKey;
  label: string;
  short: string;
  Icon: typeof Check;
}

const STEPS: Step[] = [
  { key: "track", label: "1. Einsätze erfassen", short: "Einsätze", Icon: ListChecks },
  { key: "submit", label: "2. Abrechnung einreichen", short: "Einreichen", Icon: FileSignature },
  { key: "history", label: "3. Verlauf & Archiv", short: "Verlauf", Icon: Archive },
];

interface Props {
  active: BillingStepKey;
  completed: Set<BillingStepKey>;
  onChange: (key: BillingStepKey) => void;
}

export default function BillingStepper({ active, completed, onChange }: Props) {
  const activeIdx = STEPS.findIndex((s) => s.key === active);

  return (
    <div className="rounded-[2rem] bg-white border-2 border-slate-100 p-3">
      <div className="flex items-center gap-1.5">
        {STEPS.map((step, idx) => {
          const isActive = step.key === active;
          const isDone = completed.has(step.key);
          const Icon = isDone ? Check : step.Icon;

          return (
            <div key={step.key} className="flex items-center flex-1 min-w-0">
              <button
                onClick={() => onChange(step.key)}
                className={`flex items-center gap-2 px-2.5 py-2 rounded-2xl transition-all flex-1 min-w-0 ${
                  isActive
                    ? "bg-emerald-50"
                    : "hover:bg-slate-50"
                }`}
                aria-current={isActive ? "step" : undefined}
              >
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white"
                      : isDone
                        ? "bg-emerald-100 text-emerald-600"
                        : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
                </div>
                <span
                  className={`text-[11px] font-black truncate ${
                    isActive ? "text-emerald-700" : isDone ? "text-emerald-600" : "text-slate-400"
                  }`}
                >
                  {step.short}
                </span>
              </button>
              {idx < STEPS.length - 1 && (
                <div className="w-2 h-0.5 bg-slate-100 shrink-0 rounded-full" aria-hidden />
              )}
            </div>
          );
        })}
      </div>

      {/* Progress line */}
      <div className="mt-2 h-1 bg-slate-100 rounded-full overflow-hidden">
        <motion.div
          initial={false}
          animate={{ width: `${((activeIdx + 1) / STEPS.length) * 100}%` }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full"
        />
      </div>
    </div>
  );
}

export const BILLING_STEPS = STEPS;
