// Helper to lookup DiagnoseItem in the hierarchical categories.
import { DIAGNOSIS_CATEGORIES, type DiagnoseItem, type CareNeedType } from "@/lib/diagnosisCategories";
import { CARE_NEED_LABELS } from "@/lib/careNeedLabels";

export function findDiagnoseItem(id: CareNeedType): DiagnoseItem | null {
  for (const category of DIAGNOSIS_CATEGORIES) {
    for (const item of category.items) {
      if (item.id === id) return item;
      if (item.children) {
        const child = item.children.find((c) => c.id === id);
        if (child) return child;
      }
    }
  }
  return null;
}

export function getCareNeedLabel(id: CareNeedType): string {
  const item = findDiagnoseItem(id);
  if (item) return item.label;
  if (CARE_NEED_LABELS[id]) return CARE_NEED_LABELS[id];
  return String(id)
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
