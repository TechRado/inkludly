// Quelle der Gruppen: DIAGNOSIS_CATEGORIES in src/lib/diagnosisCategories.ts
//   id: "neurodivergence" | "physical" | "senses" | "medical"
import { Accessibility, Ear, HeartPulse, Infinity as InfinityIcon, type LucideIcon } from "lucide-react";
import { DIAGNOSIS_CATEGORIES, type DiagnoseItem, type CareNeedType } from "@/lib/diagnosisCategories";

/** = Diagnosegruppe. Keys exakt wie DIAGNOSIS_CATEGORIES[].id */
export type CareGroupId = "neurodivergence" | "physical" | "senses" | "medical";

export interface CareGroup {
  id: CareGroupId;
  label: string;
  icon: LucideIcon;
  shape: "kreis" | "raute" | "dreieck" | "quadrat";
  /** Statische Klassen (Tailwind JIT braucht ausgeschriebene Strings) */
  cls: { text: string; subtle: string; border: string; solid: string };
}

/** Vom Owner bestätigt. Alternative war Brain. */
export const NEURODIVERGENCE_ICON: LucideIcon = InfinityIcon;
/** Vom Owner bestätigt. */
export const PHYSICAL_ICON: LucideIcon = Accessibility;
/** Vom Owner bestätigt. */
export const SENSES_ICON: LucideIcon = Ear;
/** Vom Owner bestätigt. */
export const MEDICAL_ICON: LucideIcon = HeartPulse;

export const CARE_GROUPS: Record<CareGroupId, CareGroup> = {
  neurodivergence: {
    id: "neurodivergence",
    label: "Neurodivergenz & Entwicklung",
    icon: NEURODIVERGENCE_ICON,
    shape: "kreis",
    cls: {
      text: "text-cat-neurodivergence",
      subtle: "bg-cat-neurodivergence-subtle",
      border: "border-cat-neurodivergence-border",
      solid: "bg-cat-neurodivergence text-cat-neurodivergence-foreground",
    },
  },
  physical: {
    id: "physical",
    label: "Körper & Mobilität",
    icon: PHYSICAL_ICON,
    shape: "raute",
    cls: {
      text: "text-cat-physical",
      subtle: "bg-cat-physical-subtle",
      border: "border-cat-physical-border",
      solid: "bg-cat-physical text-cat-physical-foreground",
    },
  },
  senses: {
    id: "senses",
    label: "Sinne & Kommunikation",
    icon: SENSES_ICON,
    shape: "dreieck",
    cls: {
      text: "text-cat-senses",
      subtle: "bg-cat-senses-subtle",
      border: "border-cat-senses-border",
      solid: "bg-cat-senses text-cat-senses-foreground",
    },
  },
  medical: {
    id: "medical",
    label: "Medizinisch & Komplex",
    icon: MEDICAL_ICON,
    shape: "quadrat",
    cls: {
      text: "text-cat-medical",
      subtle: "bg-cat-medical-subtle",
      border: "border-cat-medical-border",
      solid: "bg-cat-medical text-cat-medical-foreground",
    },
  },
};

export const CARE_GROUP_ORDER: CareGroupId[] = ["neurodivergence", "physical", "senses", "medical"];

/**
 * Vom Owner bestätigt.
 * Enum-Werte, die in keiner Gruppe von DIAGNOSIS_CATEGORIES stehen (Stand main @ 7f95a8b).
 * Zuordnung nur für die Darstellung, keine DB-Änderung.
 */
export const UNGROUPED_CARE_NEED_OVERRIDES: Record<string, CareGroupId> = {
  sozial_emotionale_stoerungen: "neurodivergence",
  lernbehinderungen: "neurodivergence",
  fehlbildungen_dysmelien: "physical",
};

function collect(items: DiagnoseItem[], group: CareGroupId, map: Map<string, CareGroupId>) {
  for (const item of items) {
    map.set(item.id, group);
    if (item.children) collect(item.children, group, map);
  }
}

/** care_need_type → Gruppe, aus DIAGNOSIS_CATEGORIES abgeleitet (inkl. Untertypen). */
const NEED_TO_GROUP: Map<string, CareGroupId> = (() => {
  const map = new Map<string, CareGroupId>();
  for (const g of DIAGNOSIS_CATEGORIES) collect(g.items, g.id as CareGroupId, map);
  return map;
})();

/**
 * Liefert die Gruppe eines Bedarfs. Rückgabe null nur für unbekannte Werte
 * (dann ohne Gruppenfarbe rendern: neutrale Badge mit Label, kein Gruppen-Icon).
 */
export function groupForCareNeed(id: CareNeedType | string): CareGroupId | null {
  const key = String(id);
  return NEED_TO_GROUP.get(key) ?? UNGROUPED_CARE_NEED_OVERRIDES[key] ?? null;
}

/** Eindeutige Gruppen einer Bedarfsliste, in CARE_GROUP_ORDER (für Profil-Übersicht). */
export function groupsForCareNeeds(ids: (CareNeedType | string)[]): CareGroupId[] {
  const set = new Set(ids.map(groupForCareNeed).filter((g): g is CareGroupId => g !== null));
  return CARE_GROUP_ORDER.filter((g) => set.has(g));
}
