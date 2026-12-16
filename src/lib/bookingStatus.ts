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
    description: "Einsatz beendet, von beiden bestätigt",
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

/**
 * State-Machine: Welche Übergänge sind erlaubt?
 */
const TRANSITIONS: Record<BookingRole, Partial<Record<BookingStatus, BookingStatus[]>>> = {
  parent: {
    pending: ["cancelled"],
    confirmed: ["active", "cancelled", "no_show"],
    active: ["completed"],
  },
  sitter: {
    pending: ["confirmed", "rejected"],
    confirmed: ["active", "cancelled"],
    active: ["completed"],
  },
};

export const canTransition = (
  from: BookingStatus,
  to: BookingStatus,
  role: BookingRole,
): boolean => (TRANSITIONS[role][from] ?? []).includes(to);

/** Tab-Konfiguration für Buchungs-Listen pro Rolle */
export interface BookingTab {
  key: string;
  label: string;
  statuses: BookingStatus[];
}

export const getStatusTabs = (role: BookingRole): BookingTab[] =>
  role === "parent"
    ? [
        { key: "requests", label: "Anfragen", statuses: ["pending"] },
        { key: "upcoming", label: "Bevorstehend", statuses: ["confirmed", "active"] },
        { key: "past", label: "Vergangen", statuses: ["completed", "rejected", "cancelled", "no_show"] },
      ]
    : [
        { key: "new", label: "Neu", statuses: ["pending"] },
        { key: "confirmed", label: "Bestätigt", statuses: ["confirmed", "active"] },
        { key: "done", label: "Abgeschlossen", statuses: ["completed", "rejected", "cancelled", "no_show"] },
      ];

/** Counterpart-Label aus Sicht des Viewers */
export const getCounterpartLabel = (role: BookingRole): string =>
  role === "parent" ? "Fachkraft" : "Familie";

/**
 * Formatiert einen Zeitraum als "Mi, 30. Apr · 14:00–17:00 Uhr".
 * Akzeptiert ISO-Strings oder Date-Objekte.
 */
export const formatBookingTimeRange = (
  start: string | Date,
  end?: string | Date | null,
): string => {
  const startDate = typeof start === "string" ? new Date(start) : start;
  if (Number.isNaN(startDate.getTime())) return "—";

  const dateFmt = new Intl.DateTimeFormat("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
  const timeFmt = new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const datePart = dateFmt.format(startDate);
  const startTime = timeFmt.format(startDate);

  if (!end) return `${datePart} · ${startTime} Uhr`;

  const endDate = typeof end === "string" ? new Date(end) : end;
  if (Number.isNaN(endDate.getTime())) return `${datePart} · ${startTime} Uhr`;
  const endTime = timeFmt.format(endDate);

  return `${datePart} · ${startTime}–${endTime} Uhr`;
};

/** Dauer in Minuten zwischen zwei Zeitpunkten (oder 0). */
export const getBookingDurationMinutes = (
  start: string | Date,
  end: string | Date,
): number => {
  const s = typeof start === "string" ? new Date(start).getTime() : start.getTime();
  const e = typeof end === "string" ? new Date(end).getTime() : end.getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return Math.round((e - s) / 60000);
};
