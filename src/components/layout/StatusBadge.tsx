import { Clock, CheckCircle2, XCircle, Ban, AlertTriangle, PlayCircle, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "rejected"
  | "cancelled"
  | "no_show";

export type BillingStatus = "draft" | "submitted" | "approved" | "paid" | "rejected";

type AnyStatus = BookingStatus | BillingStatus | string;

interface StatusMeta {
  label: string;
  classes: string;
  icon: typeof Clock;
}

const meta: Record<string, StatusMeta> = {
  // Booking
  pending: { label: "Ausstehend", classes: "bg-warning-muted text-warning-foreground", icon: Clock },
  confirmed: { label: "Bestätigt", classes: "bg-info-muted text-info", icon: CheckCircle2 },
  active: { label: "Aktiv", classes: "bg-info-muted text-info", icon: PlayCircle },
  completed: { label: "Abgeschlossen", classes: "bg-success-muted text-success", icon: CheckCheck },
  rejected: { label: "Abgelehnt", classes: "bg-danger-muted text-destructive", icon: XCircle },
  cancelled: { label: "Storniert", classes: "bg-muted text-muted-foreground", icon: Ban },
  no_show: { label: "Nicht erschienen", classes: "bg-danger-muted text-destructive", icon: AlertTriangle },
  // Billing
  draft: { label: "Entwurf", classes: "bg-muted text-muted-foreground", icon: Clock },
  submitted: { label: "Eingereicht", classes: "bg-info-muted text-info", icon: Clock },
  approved: { label: "Genehmigt", classes: "bg-success-muted text-success", icon: CheckCircle2 },
  paid: { label: "Bezahlt", classes: "bg-success-muted text-success", icon: CheckCheck },
};

interface StatusBadgeProps {
  status: AnyStatus;
  /** Override label */
  label?: string;
  size?: "sm" | "md";
  className?: string;
  showIcon?: boolean;
}

/**
 * Einheitliches Status-Badge mit Icon + DE-Label, gemappt auf semantische Tokens.
 */
const StatusBadge = ({ status, label, size = "md", className, showIcon = true }: StatusBadgeProps) => {
  const m = meta[status] ?? { label: status, classes: "bg-muted text-muted-foreground", icon: Clock };
  const Icon = m.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md font-medium",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs",
        m.classes,
        className,
      )}
    >
      {showIcon && <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />}
      {label ?? m.label}
    </span>
  );
};

export default StatusBadge;
