import { CheckCircle2, XCircle, Clock, Ban, AlertTriangle, Play, CheckCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Single source of truth for booking status across the app.
 */
export type BookingStatus =
  | "pending"
  | "confirmed"
  | "active"
  | "completed"
  | "rejected"
  | "cancelled"
  | "no_show";

export type BookingRole = "parent" | "sitter";

export interface BookingStatusMeta {
  label: string;
  description: string;
  /** Tailwind classes using semantic tokens */
  badgeClasses: string;
  icon: LucideIcon;
  /** Semantic color name */
  tone: "warning" | "info" | "success" | "danger" | "muted";
}

export const BOOKING_STATUS_META: Record<BookingStatus, BookingStatusMeta> = {
  pending: {
    label: "Ausstehend",
    description: "Wartet auf Antwort der Fachkraft",
    badgeClasses: "bg-warning-muted text-warning-foreground",
    icon: Clock,
    tone: "warning",
  },
  confirmed: {
    label: "Bestätigt",
    description: "Termin ist fest vereinbart",
    badgeClasses: "bg-info-muted text-info",
    icon: CheckCircle2,
    tone: "info",
  },
  active: {
    label: "Laufend",
    description: "Einsatz läuft gerade",
    badgeClasses: "bg-info-muted text-info",
    icon: Play,
    tone: "info",
  },
  completed: {
    label: "Abgeschlossen",
    description: "Einsatz beendet, abrechnungsfähig",
    badgeClasses: "bg-success-muted text-success",
    icon: CheckCheck,
    tone: "success",
  },
  rejected: {
    label: "Abgelehnt",
    description: "Anfrage wurde abgelehnt",
    badgeClasses: "bg-danger-muted text-destructive",
    icon: XCircle,
    tone: "danger",
  },
  cancelled: {
    label: "Storniert",
    description: "Buchung wurde storniert",
    badgeClasses: "bg-muted text-muted-foreground",
    icon: Ban,
    tone: "muted",
  },
  no_show: {
    label: "Nicht erschienen",
    description: "Fachkraft ist nicht erschienen",
    badgeClasses: "bg-danger-muted text-destructive",
    icon: AlertTriangle,
    tone: "danger",
  },
};

export const getStatusMeta = (status: BookingStatus | string): BookingStatusMeta =>
  BOOKING_STATUS_META[status as BookingStatus] ?? BOOKING_STATUS_META.pending;

export type BookingAction =
  | "respond"
  | "cancel"
  | "no_show"
  | "start"
  | "end"
  | "complete"
  | "confirm_time";

/**
 * Returns allowed actions for a booking based on status + role.
 */
export const getNextActions = (status: BookingStatus, role: BookingRole): BookingAction[] => {
  if (role === "parent") {
    switch (status) {
      case "pending":
        return ["cancel"];
      case "confirmed":
        return ["start", "cancel", "no_show"];
      case "active":
        return ["end"];
      default:
        return [];
    }
  }
  // sitter
  switch (status) {
    case "pending":
      return ["respond"];
    case "confirmed":
      return ["start"];
    case "active":
      return ["end"];
    case "completed":
      return ["confirm_time", "complete"];
    default:
      return [];
  }
};

/** Status-Gruppen für Tabs/Filterung */
export const STATUS_GROUPS = {
  open: ["pending"] as BookingStatus[],
  upcoming: ["confirmed"] as BookingStatus[],
  inProgress: ["active"] as BookingStatus[],
  done: ["completed"] as BookingStatus[],
  closed: ["rejected", "cancelled", "no_show"] as BookingStatus[],
};
