import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, AlertTriangle } from "lucide-react";
import { CARE_GROUPS, type CareGroupId } from "@/lib/careCategories";
import { CategoryChip } from "@/components/CategoryChip";
import { logAccess } from "@/lib/auditLog";
import type { Severity } from "@/lib/diagnosisHierarchy";
import { SEVERITY_LABELS } from "@/lib/diagnosisHierarchy";

// ── Types ──────────────────────────────────────────────────────────────────

interface DiagnosisItem {
  key: string;
  label: string;
  hint?: string;
}

const SELECTOR_GROUP: Record<string, CareGroupId> = {
  neuro: "neurodivergence",
  koerper: "physical",
  sinne: "senses",
  medizin: "medical",
};

interface Group {
  id: string;
  label: string;
  items: DiagnosisItem[];
  medicalWarning?: boolean;
}

import type { Database } from "@/integrations/supabase/types";

export type CareNeedType = Database["public"]["Enums"]["care_need_type"];

export interface CareNeedCatalogEntry {
  need_type: CareNeedType;
  label: string;
}
export const CARE_NEEDS_CATALOG: CareNeedCatalogEntry[] = [];

export interface CareNeedsSelectorProps {
  childId?: string;
  selected: CareNeedType[];
  onChange: (selected: CareNeedType[]) => void;
  disabled?: boolean;
  verifiedSkills?: Set<string>;
  /** Optional: map of careNeedKey → severity. Enables severity UI. */
  severityMap?: Record<string, Severity | null>;
  onSeverityChange?: (key: string, severity: Severity | null) => void;
}

// ── Diagnosis Groups ───────────────────────────────────────────────────────

const GROUPS: Group[] = [
  {
    id: "neuro",
    label: "Neurodivergenz & Entwicklung",
    items: [
      { key: "autismus_spektrum", label: "Autismus-Spektrum (allgemein)" },
      { key: "autismus_asperger", label: "Asperger-Autismus" },
      { key: "autismus_non_speaking", label: "Non-speaking Autismus" },
      { key: "autismus_pda", label: "PDA-Profil" },
      { key: "adhs_ads", label: "ADHS / ADS" },
      { key: "trisomie_21", label: "Trisomie 21 (Down-Syndrom)" },
      { key: "geistige_behinderung", label: "Geistige Behinderung" },
      { key: "globale_entwicklungsverzoegerung", label: "Globale Entwicklungsverzögerung" },
      { key: "sozial_emotionale_stoerungen", label: "Sozial-emotionale Störungen" },
      { key: "fasd", label: "FASD" },
      { key: "tourette", label: "Tourette-Syndrom" },
      { key: "bindungsstoerung", label: "Bindungsstörung" },
      { key: "rett_syndrom", label: "Rett-Syndrom" },
      { key: "angelman_syndrom", label: "Angelman-Syndrom" },
    ],
  },
  {
    id: "koerper",
    label: "Körper & Mobilität",
    items: [
      { key: "cerebralparese", label: "Cerebralparese" },
      { key: "rollstuhl_nutzer", label: "Rollstuhlnutzer:in" },
      { key: "spina_bifida", label: "Spina Bifida" },
      { key: "muskelerkrankungen", label: "Muskelerkrankung" },
      { key: "laehmung", label: "Lähmung (Para-/Tetraplegie)" },
      { key: "prothesen_orthesen", label: "Prothesen / Orthesen" },
    ],
  },
  {
    id: "sinne",
    label: "Sinne & Kommunikation",
    items: [
      { key: "hoerschaedigung_gehoerlosigkeit", label: "Hörschädigung / Gehörlosigkeit" },
      { key: "sehbehinderung_blindheit", label: "Sehbehinderung / Blindheit" },
      { key: "unterstuetzte_kommunikation", label: "Unterstützte Kommunikation" },
      { key: "sprachstoerungen", label: "Sprachstörungen (Mutismus, Stottern …)" },
    ],
  },
  {
    id: "medizin",
    label: "Medizinische Begleitung",
    medicalWarning: true,
    items: [
      { key: "chronische_erkrankungen", label: "Chronische Erkrankung" },
      { key: "schwere_allergien", label: "Schwere Allergie" },
      { key: "epilepsie", label: "Epilepsie" },
      { key: "diabetes_typ1", label: "Diabetes Typ 1" },
      { key: "komplexe_med_beduerfnisse", label: "Komplexe med. Bedürfnisse (Sonde, Beatmung …)" },
    ],
  },
];

// Flat catalog for AI suggestions etc.
CARE_NEEDS_CATALOG.push(
  ...GROUPS.flatMap((g) =>
    g.items.map((i) => ({ need_type: i.key as CareNeedType, label: i.label })),
  ),
);

// ── Sub-components ─────────────────────────────────────────────────────────

interface DiagnosisChipProps {
  item: DiagnosisItem;
  isSelected: boolean;
  onToggle: () => void;
  disabled: boolean;
  group: CareGroupId;
  severity?: Severity | null;
  onSeverityChange?: (s: Severity | null) => void;
}

const SEVERITIES: Severity[] = ["mild", "moderate", "intensive"];

const DiagnosisChip = ({
  item,
  isSelected,
  onToggle,
  disabled,
  group,
  severity,
  onSeverityChange,
}: DiagnosisChipProps) => (
  <div className={`flex items-center gap-2 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
    <CategoryChip group={group} selected={isSelected} onToggle={onToggle} label={item.label} />
    {isSelected && onSeverityChange && (
      <select
        value={severity ?? ""}
        onChange={(e) => onSeverityChange((e.target.value || null) as Severity | null)}
        disabled={disabled}
        className="text-[10px] font-bold rounded-full px-2 py-1 bg-white border border-slate-200 text-slate-600 focus:outline-none focus:border-slate-400"
        title="Schweregrad (optional)"
      >
        <option value="">Schweregrad?</option>
        {SEVERITIES.map((s) => (
          <option key={s} value={s}>
            {SEVERITY_LABELS[s]}
          </option>
        ))}
      </select>
    )}
  </div>
);

interface GroupSectionProps {
  group: Group;
  selected: string[];
  onToggle: (key: string) => void;
  disabled: boolean;
  severityMap?: Record<string, Severity | null>;
  onSeverityChange?: (key: string, s: Severity | null) => void;
}

const GroupSection = ({ group, selected, onToggle, disabled, severityMap, onSeverityChange }: GroupSectionProps) => {
  const [open, setOpen] = useState(true);
  const visual = CARE_GROUPS[SELECTOR_GROUP[group.id]];
  const Icon = visual.icon;
  const selectedCount = group.items.filter((i) => selected.includes(i.key)).length;

  return (
    <div className={`overflow-hidden rounded-lg border ${visual.cls.border} ${visual.cls.subtle}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <Icon className={`h-5 w-5 shrink-0 ${visual.cls.text}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className={`text-body font-semibold leading-tight ${visual.cls.text}`}>{group.label}</p>
          <p className="mt-0.5 text-body-s text-muted-foreground">{group.items.length} Diagnosen</p>
        </div>
        {selectedCount > 0 && (
          <span className={`rounded-sm px-2 py-0.5 text-label ${visual.cls.text}`}>
            {selectedCount} gewählt
          </span>
        )}
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.2 }} className="shrink-0">
          <ChevronDown className="w-4 h-4 text-slate-500" />
        </motion.div>
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {group.medicalWarning && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-100/60 border border-rose-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-rose-700 leading-snug">
                    <strong>Hinweis:</strong> Bei diesen Diagnosen wird dein Sitter vor dem Einsatz informiert und muss
                    entsprechende Kenntnisse nachweisen.
                  </p>
                </div>
              )}

              {group.id === "neuro" && (
                <p className="text-[11px] text-slate-500 leading-snug">
                  Tipp: „Autismus-Spektrum (allgemein)" reicht meistens — Sub-Typen nur wählen, wenn sie für deinen
                  Alltag wichtig sind.
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {group.items.map((item) => (
                  <DiagnosisChip
                    key={item.key}
                    item={item}
                    isSelected={selected.includes(item.key)}
                    onToggle={() => onToggle(item.key)}
                    disabled={!!disabled}
                    group={SELECTOR_GROUP[group.id]}
                    severity={severityMap?.[item.key] ?? null}
                    onSeverityChange={
                      onSeverityChange ? (s) => onSeverityChange(item.key, s) : undefined
                    }
                  />
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────────────

const CareNeedsSelector = ({
  childId,
  selected,
  onChange,
  disabled = false,
  severityMap,
  onSeverityChange,
}: CareNeedsSelectorProps) => {
  useEffect(() => {
    if (childId) {
      logAccess("view_child_diagnosis", "child", childId, {
        diagnosisCount: selected.length,
      });
    }
  }, [childId]);

  const toggle = (key: string) => {
    if (disabled) return;
    const k = key as CareNeedType;
    const next = selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k];
    onChange(next);
  };

  const totalSelected = selected.length;

  return (
    <div className="space-y-3">
      {totalSelected > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200"
        >
          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
          <p className="text-xs font-bold text-emerald-700">
            {totalSelected} {totalSelected === 1 ? "Diagnose" : "Diagnosen"} ausgewählt
          </p>
        </motion.div>
      )}

      {GROUPS.map((group, i) => (
        <motion.div
          key={group.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.06 }}
        >
          <GroupSection
            group={group}
            selected={selected}
            onToggle={toggle}
            disabled={disabled}
            severityMap={severityMap}
            onSeverityChange={onSeverityChange}
          />
        </motion.div>
      ))}

      <p className="text-xs text-slate-500 text-center px-2 leading-snug">
        Diagnosen sind Art. 9 DSGVO Gesundheitsdaten und werden verschlüsselt gespeichert. Nur du und dein Sitter sehen
        diese Informationen.
      </p>
    </div>
  );
};

export default CareNeedsSelector;
