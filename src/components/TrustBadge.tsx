import { Brain, Hand, AlertTriangle, MessageSquare, CheckCircle2, Heart, Shield, Star, Ear } from "lucide-react";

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
  uk_profi: {
    id: "uk_profi",
    icon: MessageSquare,
    label: "UK-Profi",
    description: "Kompetenz in Unterstützter Kommunikation (Talker, Gebärden)",
    variant: "sage",
  },
  krisensicher: {
    id: "krisensicher",
    icon: AlertTriangle,
    label: "Krisensicher",
    description: "Souveräner Umgang mit herausforderndem Verhalten",
    variant: "warm",
  },
  pflege_erfahren: {
    id: "pflege_erfahren",
    icon: Hand,
    label: "Pflege-erfahren",
    description: "Erfahrung in der Grundpflege und medizinischen Begleitung",
    variant: "trust",
  },
  gebaerdensprache: {
    id: "gebaerdensprache",
    icon: Ear,
    label: "Gebärdensprache",
    description: "Kommunikation in Gebärdensprache (DGS) möglich",
    variant: "sage",
  },
};

// Dynamic badges calculated from data
export function computeDynamicBadges({
  completedBookings,
  confirmedBookings,
  totalBookings,
}: {
  completedBookings: number;
  confirmedBookings: number;
  totalBookings: number;
}): TrustBadgeData[] {
  const badges: TrustBadgeData[] = [];

  // Reliability badge: ≥95% confirmed rate with min 5 bookings
  if (totalBookings >= 5) {
    const rate = ((confirmedBookings + completedBookings) / totalBookings) * 100;
    if (rate >= 95) {
      badges.push({
        id: "zuverlaessig",
        icon: CheckCircle2,
        label: "Zuverlässig",
        description: `${Math.round(rate)}% bestätigte Termine – sehr verlässlich`,
        variant: "gold",
      });
    }
  }

  // Experienced badge: ≥20 completed bookings
  if (completedBookings >= 20) {
    badges.push({
      id: "erfahren",
      icon: Star,
      label: "Erfahren",
      description: `${completedBookings}+ Einsätze erfolgreich abgeschlossen`,
      variant: "sage",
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
    bg: "bg-amber-50 dark:bg-amber-950/30",
    border: "border-amber-200 dark:border-amber-800",
    icon: "text-amber-600 dark:text-amber-400",
    text: "text-amber-800 dark:text-amber-300",
  },
};

const TrustBadge = ({ badge }: TrustBadgeProps) => {
  const Icon = badge.icon;
  const styles = variantStyles[badge.variant];

  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${styles.bg} ${styles.border}`}>
      <div className={`mt-0.5 flex-shrink-0 rounded-lg p-1.5 ${styles.bg} ${styles.icon}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <p className={`text-sm font-semibold leading-tight ${styles.text}`}>{badge.label}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{badge.description}</p>
      </div>
    </div>
  );
};

export default TrustBadge;
