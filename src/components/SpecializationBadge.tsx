import { Brain, Hand, AlertTriangle, MessageSquare } from "lucide-react";

const iconMap = {
  "autismus-buddy": Brain,
  "uk-profi": MessageSquare,
  "krisensicher": AlertTriangle,
  "pflege-erfahren": Hand,
} as const;

const labelMap = {
  "autismus-buddy": "Autismus-Buddy",
  "uk-profi": "UK-Profi",
  "krisensicher": "Krisensicher",
  "pflege-erfahren": "Pflege-erfahren",
} as const;

type BadgeType = keyof typeof iconMap;

interface SpecializationBadgeProps {
  type: BadgeType;
  variant?: "trust" | "sage" | "warm";
}

const SpecializationBadge = ({ type, variant = "trust" }: SpecializationBadgeProps) => {
  const Icon = iconMap[type];
  const label = labelMap[type];
  const className =
    variant === "sage"
      ? "inline-flex items-center gap-1 rounded-sm bg-sage-light px-2 py-0.5 text-sm font-semibold text-sage"
      : variant === "warm"
        ? "inline-flex items-center gap-1 rounded-sm bg-warning-muted px-2 py-0.5 text-sm font-semibold text-warning"
        : "inline-flex items-center gap-1 rounded-sm bg-trust px-2 py-0.5 text-sm font-semibold text-trust-foreground";

  return (
    <span className={className}>
      <Icon className="w-3.5 h-3.5" />
      {label}
    </span>
  );
};

export default SpecializationBadge;
export type { BadgeType };
