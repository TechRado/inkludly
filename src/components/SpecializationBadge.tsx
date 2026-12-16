import { Brain, Hand, AlertTriangle, MessageSquare } from "lucide-react";
import { Badge } from "@/components/ui/badge";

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
  /** Bleibt in der API. Darstellung ist immer Outline mit Icon. */
  variant?: "trust" | "sage" | "warm";
}

const SpecializationBadge = ({ type }: SpecializationBadgeProps) => {
  const Icon = iconMap[type];
  const label = labelMap[type];

  return (
    <Badge variant="outline">
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </Badge>
  );
};

export default SpecializationBadge;
export type { BadgeType };
