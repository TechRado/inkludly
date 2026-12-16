import { CARE_GROUPS, type CareGroupId } from "@/lib/careCategories";
import { cn } from "@/lib/utils";

/**
 * Interaktiver Filter- oder Auswahl-Chip.
 * `label` (optional, v1.3) ist der konkrete Bedarf und der zugängliche Name.
 * Ohne Label steht der Gruppenname. Kein aria-label, Icon bleibt aria-hidden.
 */
export function CategoryChip({
  group,
  selected,
  onToggle,
  count,
  label,
}: {
  group: CareGroupId;
  selected: boolean;
  onToggle: () => void;
  count?: number;
  label?: string;
}) {
  const c = CARE_GROUPS[group];
  const Icon = c.icon;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-md border-control px-3 text-base font-semibold",
        "transition-[background-color,border-color,color,transform] duration-fast ease-standard",
        "active:scale-[0.97] motion-reduce:transform-none",
        "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected ? cn(c.cls.solid, "border-transparent") : cn("bg-card", c.cls.border, c.cls.text, "hover:bg-accent"),
      )}
    >
      {selected ? (
        <svg
          viewBox="0 0 24 24"
          className="check-draw h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          aria-hidden="true"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : (
        <Icon className="h-4 w-4" aria-hidden="true" />
      )}
      <span>{label ?? c.label}</span>
      {typeof count === "number" && <span className="tabular-nums font-medium">({count})</span>}
    </button>
  );
}
