import { CARE_GROUPS, type CareGroupId } from "@/lib/careCategories";
import { cn } from "@/lib/utils";

/** 10 px Form-Marker. Farbe über currentColor der Gruppe. Rein dekorativ. */
export function CategoryShape({ group, className }: { group: CareGroupId; className?: string }) {
  const shape = CARE_GROUPS[group].shape;
  return (
    <svg viewBox="0 0 10 10" className={cn("h-2.5 w-2.5 shrink-0", className)} aria-hidden="true">
      {shape === "kreis" && <circle cx="5" cy="5" r="5" fill="currentColor" />}
      {shape === "quadrat" && <rect width="10" height="10" fill="currentColor" />}
      {shape === "raute" && <path d="M5 0L10 5L5 10L0 5Z" fill="currentColor" />}
      {shape === "dreieck" && <path d="M5 0L10 10H0Z" fill="currentColor" />}
    </svg>
  );
}
