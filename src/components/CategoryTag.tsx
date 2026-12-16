import { CARE_GROUPS, type CareGroupId } from "@/lib/careCategories";
import { cn } from "@/lib/utils";

/** Nicht interaktiv. `label` ist der konkrete Bedarf, sonst das Gruppen-Label. */
export function CategoryTag({
  group,
  size = "md",
  label,
}: {
  group: CareGroupId;
  size?: "sm" | "md";
  label?: string;
}) {
  const c = CARE_GROUPS[group];
  const Icon = c.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 font-semibold",
        size === "sm" ? "min-h-7 text-label" : "min-h-8 text-body-s",
        c.cls.subtle,
        c.cls.border,
        c.cls.text,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label ?? c.label}
    </span>
  );
}
