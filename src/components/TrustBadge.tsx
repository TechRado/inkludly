import { Brain, Hand, CheckCircle2, Star, Ear, Accessibility, Stethoscope, Trophy } from "lucide-react";

export interface TrustBadgeData {
  id: string;
  icon: React.ElementType;
  label: string;
  description: string;
  variant: "trust" | "sage" | "warm" | "gold";
}

// Static badges from specializations
export const SPECIALIZATION_BADGES: Record<string, TrustBadgeData> = {
  autismus_buddy: {
    id: "autismus_buddy",
    icon: Brain,
    label: "Autismus-Buddy",
    description: "Erfahrung im Umgang mit Kindern im Autismus-Spektrum",
    variant: "trust",
  },
  gebaerdensprache: {
    id: "gebaerdensprache",
    icon: Ear,
    label: "Gebärdensprache",
    description: "Kommunikation in Gebärdensprache (DGS) möglich",
    variant: "sage",
  },
  rollstuhl: {
    id: "rollstuhl",
    icon: Accessibility,
    label: "Rollstuhl-erfahren",
    description: "Erfahrung in der Betreuung von Kindern mit Rollstuhl",
    variant: "warm",
  },
  pflege_erfahren: {
    id: "pflege_erfahren",
    icon: Stethoscope,
    label: "Medizinische Begleitung",
    description: "Erfahrung in der medizinischen Begleitung und Grundpflege",
    variant: "trust",
  },
};

// Dynamic badges calculated from data — these are "awards" earned automatically
export function computeDynamicBadges({
  completedBookings,
  confirmedBookings,
  totalBookings,
  noShowCount = 0,
}: {
  completedBookings: number;
  confirmedBookings: number;
  totalBookings: number;
  noShowCount?: number;
}): TrustBadgeData[] {
  const badges: TrustBadgeData[] = [];

  // Exclude cancelled from reliability calculation — only count meaningful bookings
  // cancelled is neutral, no_show stays in total but doesn't count as positive
  const relevantTotal = totalBookings; // cancelled already excluded upstream if needed

  if (noShowCount >= 2) {
    // 2+ no-shows: no reliability badge at all
    // fall through without adding "Zuverlässig"
  } else if (relevantTotal >= 5) {
    const rate = ((confirmedBookings + completedBookings) / relevantTotal) * 100;
    if (rate >= 95) {
      badges.push({
        id: "zuverlaessig",
        icon: Trophy,
        label: "Zuverlässig",
        description: `${Math.round(rate)}% bestätigte Termine – sehr verlässlich`,
        variant: "gold",
      });
    }
  }

  if (completedBookings >= 20) {
    badges.push({
      id: "erfahren",
      icon: Star,
      label: "Erfahren",
      description: `${completedBookings}+ Einsätze erfolgreich abgeschlossen`,
      variant: "gold",
    });
  }

  return badges;
}

interface TrustBadgeProps {
  badge: TrustBadgeData;
}

const variantStyles = {
  trust: {
    bg: "bg-[hsl(var(--trust)/0.08)]",
    border: "border-[hsl(var(--trust)/0.2)]",
    icon: "text-[hsl(var(--trust))]",
    text: "text-[hsl(var(--trust))]",
  },
  sage: {
    bg: "bg-[hsl(var(--sage)/0.08)]",
    border: "border-[hsl(var(--sage)/0.25)]",
    icon: "text-[hsl(var(--sage))]",
    text: "text-[hsl(var(--sage-foreground))]",
  },
  warm: {
    bg: "bg-[hsl(var(--warm)/0.08)]",
    border: "border-[hsl(var(--warm)/0.25)]",
    icon: "text-[hsl(var(--warm))]",
    text: "text-[hsl(var(--warm-foreground))]",
  },
  gold: {
    bg: "bg-gradient-to-br from-amber-50 to-amber-100/80 dark:from-amber-950/40 dark:to-amber-900/30",
    border: "border-amber-300 dark:border-amber-700 border-2",
    icon: "text-amber-500 dark:text-amber-400",
    text: "text-amber-800 dark:text-amber-300",
  },
};

const TrustBadge = ({ badge }: TrustBadgeProps) => {
  const Icon = badge.icon;
  const styles = variantStyles[badge.variant];

  const isAward = badge.variant === "gold";

  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${styles.bg} ${styles.border} ${isAward ? "shadow-sm" : ""}`}>
      <div className={`mt-0.5 flex-shrink-0 rounded-lg p-1.5 ${styles.icon} ${isAward ? "bg-amber-200/50 dark:bg-amber-800/30" : styles.bg}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className={`text-sm font-semibold leading-tight ${styles.text}`}>{badge.label}</p>
          {isAward && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-200/60 dark:bg-amber-800/40 px-1.5 py-0.5 rounded">
              Verdient
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{badge.description}</p>
      </div>
    </div>
  );
};

export default TrustBadge;
