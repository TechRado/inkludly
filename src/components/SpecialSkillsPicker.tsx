import {
  SPECIAL_SKILLS_OPTIONS,
  type SitterSkillAnswer,
  type SpecialSkillKey,
} from "@/lib/matchingCatalog";
import { cn } from "@/lib/utils";

// #76: Eltern und Sitter sehen dieselbe Liste in derselben Reihenfolge.

interface ChildSkillsPickerProps {
  selected: readonly string[];
  onChange: (next: SpecialSkillKey[]) => void;
  disabled?: boolean;
}

/** Eltern: Welche Fähigkeiten braucht das Kind? */
export function ChildSkillsPicker({ selected, onChange, disabled }: ChildSkillsPickerProps) {
  const toggle = (key: SpecialSkillKey) => {
    if (disabled) return;
    const set = new Set(selected);
    if (set.has(key)) set.delete(key);
    else set.add(key);
    onChange(SPECIAL_SKILLS_OPTIONS.map((s) => s.key).filter((k) => set.has(k)));
  };

  return (
    <div role="group" aria-label="Unser Kind braucht" className="flex flex-wrap gap-2">
      {SPECIAL_SKILLS_OPTIONS.map((s) => {
        const active = selected.includes(s.key);
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => toggle(s.key)}
            disabled={disabled}
            aria-pressed={active}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 disabled:cursor-default",
              active
                ? "bg-sky-500 border-sky-500 text-white"
                : cn("bg-white border-slate-100 text-slate-500", !disabled && "hover:border-sky-200"),
            )}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

interface SitterSkillsAnswersProps {
  answers: Readonly<Partial<Record<string, SitterSkillAnswer>>>;
  onChange: (next: Partial<Record<SpecialSkillKey, SitterSkillAnswer>>) => void;
}

/** Sitter: pro Fähigkeit "kann ich" oder "mache ich nicht". */
export function SitterSkillsAnswers({ answers, onChange }: SitterSkillsAnswersProps) {
  const set = (key: SpecialSkillKey, value: SitterSkillAnswer) => {
    const next = { ...answers } as Partial<Record<SpecialSkillKey, SitterSkillAnswer>>;
    // Noch einmal tippen nimmt die Angabe zurück.
    if (next[key] === value) delete next[key];
    else next[key] = value;
    onChange(next);
  };

  return (
    <ul className="space-y-2">
      {SPECIAL_SKILLS_OPTIONS.map((s) => {
        const answer = answers[s.key];
        return (
          <li
            key={s.key}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-xl bg-white/70"
          >
            <span className="text-sm font-bold text-slate-700">{s.label}</span>
            <div role="group" aria-label={s.label} className="flex gap-2">
              <button
                type="button"
                onClick={() => set(s.key, "kann")}
                aria-pressed={answer === "kann"}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all",
                  answer === "kann"
                    ? "bg-emerald-500 border-emerald-500 text-white"
                    : "bg-white border-slate-100 text-slate-500 hover:border-emerald-200",
                )}
              >
                kann ich
              </button>
              <button
                type="button"
                onClick={() => set(s.key, "nicht")}
                aria-pressed={answer === "nicht"}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition-all",
                  answer === "nicht"
                    ? "bg-slate-600 border-slate-600 text-white"
                    : "bg-white border-slate-100 text-slate-500 hover:border-slate-300",
                )}
              >
                mache ich nicht
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
