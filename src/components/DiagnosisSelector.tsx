import { useState } from "react";
import { ChevronDown, X, AlertTriangle } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  DIAGNOSIS_CATEGORIES,
  CRITICAL_DIAGNOSES,
  type DiagnoseItem,
  type DiagnosisCategory,
  type CareNeedType,
} from "@/lib/diagnosisCategories";
import { getCareNeedLabel } from "@/lib/diagnosisHelpers";
import { CARE_GROUPS, groupForCareNeed, type CareGroupId } from "@/lib/careCategories";
import { CategoryChip } from "@/components/CategoryChip";
import { CategoryTag } from "@/components/CategoryTag";

export type Severity = "mild" | "moderate" | "intensive" | null;

interface DiagnosisSelectorProps {
  selected: CareNeedType[];
  severityMap: Record<string, Severity>;
  onChange: (selected: CareNeedType[]) => void;
  onSeverityChange: (id: CareNeedType, severity: Severity) => void;
  disabled?: boolean;
}

const SEVERITY_OPTIONS: { value: Exclude<Severity, null>; label: string }[] = [
  { value: "mild", label: "Mild" },
  { value: "moderate", label: "Moderat" },
  { value: "intensive", label: "Intensiv" },
];

export default function DiagnosisSelector({
  selected,
  severityMap,
  onChange,
  onSeverityChange,
  disabled = false,
}: DiagnosisSelectorProps) {
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const isSelected = (id: CareNeedType) => selected.includes(id);

  const toggle = (item: DiagnoseItem) => {
    if (disabled) return;
    if (isSelected(item.id)) {
      onChange(selected.filter((s) => s !== item.id));
    } else {
      onChange([...selected, item.id]);
    }
  };

  const remove = (id: CareNeedType) => {
    if (disabled) return;
    onChange(selected.filter((s) => s !== id));
  };

  const countSelected = (category: DiagnosisCategory): number => {
    return selected.filter((id) => {
      return category.items.some(
        (item) => item.id === id || item.children?.some((c) => c.id === id),
      );
    }).length;
  };

  const hasCritical = selected.some((id) => CRITICAL_DIAGNOSES.includes(id));

  const renderItem = (item: DiagnoseItem, groupId: CareGroupId, depth = 0) => {
    const hasChildren = !!item.children && item.children.length > 0;
    const selectedHere = isSelected(item.id);

    return (
      <div key={item.id} className={depth > 0 ? "ml-5 border-l border-border pl-3" : ""}>
        <CategoryChip
          group={groupId}
          selected={selectedHere}
          onToggle={() => toggle(item)}
          label={item.label}
        />
        {item.description && depth === 0 && (
          <p className="mt-1 text-body-s text-muted-foreground">{item.description}</p>
        )}
        {hasChildren && (
          <div className="mt-1 space-y-0.5">
            {item.children!.map((child) => renderItem(child, groupId, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* CATEGORY DROPDOWNS */}
      <div className="space-y-2">
        {DIAGNOSIS_CATEGORIES.map((category) => {
          const isOpen = openCategory === category.id;
          const count = countSelected(category);
          const group = CARE_GROUPS[category.id as CareGroupId];
          const Icon = group.icon;

          return (
            <div key={category.id} className="overflow-hidden">
              <button
                type="button"
                onClick={() => !disabled && setOpenCategory(isOpen ? null : category.id)}
                disabled={disabled}
                className={`flex min-h-11 w-full items-center justify-between rounded-lg border px-3 py-2 ${group.cls.border} ${group.cls.subtle} ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Icon className={`h-5 w-5 shrink-0 ${group.cls.text}`} aria-hidden="true" />
                  <div className="min-w-0 text-left">
                    <p className={`truncate text-body font-semibold ${group.cls.text}`}>{category.label}</p>
                    <p className="text-body-s text-muted-foreground">
                      {count === 0 ? "Auswählen" : `${count} ausgewählt`}
                    </p>
                  </div>
                </div>
                <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
                  <ChevronDown className="h-5 w-5 text-foreground" aria-hidden="true" />
                </motion.div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-2 space-y-2 rounded-lg border border-border bg-card p-3">
                      {category.items.map((item) => renderItem(item, category.id as CareGroupId))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* SELECTED SUMMARY */}
      {selected.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3"
        >
          <p className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
            {selected.length} Diagnose{selected.length > 1 ? "n" : ""} ausgewählt
          </p>
          <div className="space-y-2">
            {selected.map((id) => {
              const severity = severityMap[id] ?? null;
              const label = getCareNeedLabel(id);
              return (
                <div
                  key={id}
                  className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-emerald-100"
                >
                  <div className="flex-1 min-w-0">
                    {groupForCareNeed(id) ? (
                      <CategoryTag group={groupForCareNeed(id)!} label={label} size="sm" />
                    ) : (
                      <p className="text-body font-semibold text-foreground">{label}</p>
                    )}
                    {!disabled && (
                      <select
                        value={severity ?? ""}
                        onChange={(e) =>
                          onSeverityChange(id, (e.target.value || null) as Severity)
                        }
                        className="mt-1.5 text-xs px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-400"
                      >
                        <option value="">Schweregrad?</option>
                        {SEVERITY_OPTIONS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    )}
                    {disabled && severity && (
                      <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                        Schweregrad:{" "}
                        {severity === "mild" ? "mild" : severity === "moderate" ? "moderat" : "intensiv"}
                      </p>
                    )}
                  </div>
                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => remove(id)}
                      className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-100 transition-colors shrink-0"
                      title="Entfernen"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {/* CRITICAL WARNING */}
      {hasCritical && (
        <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-rose-50 border border-rose-200">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-bold text-rose-800">Besondere Aufmerksamkeit erforderlich</p>
            <p className="text-xs text-rose-700 mt-0.5 leading-snug">
              Für Kinder mit Epilepsie, Diabetes Typ 1, Anaphylaxie oder Beatmungs-Bedürfnissen muss
              ein schriftlicher Notfallplan vorliegen. Dein Sitter wird vor dem ersten Einsatz
              informiert und muss entsprechende Kenntnisse nachweisen.
            </p>
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500 text-center px-2 leading-snug">
        Diagnosen sind Art. 9 DSGVO Gesundheitsdaten und werden verschlüsselt gespeichert. Nur du
        und dein Sitter sehen diese Informationen.
      </p>
    </div>
  );
}
