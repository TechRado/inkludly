import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import StatusBadge from "@/components/layout/StatusBadge";
import type { BookingStatus } from "@/lib/bookingStatus";
import { formatBookingTimeRange } from "@/lib/bookingStatus";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

export interface BookingCardData {
  id: string;
  status: BookingStatus;
  /** Counterpart-Name (Sitter aus Sicht der Eltern, Eltern aus Sicht des Sitters) */
  counterpartName: string;
  counterpartAvatarUrl?: string | null;
  /** Wenn ISO-Zeitpunkte vorliegen */
  scheduledStart?: string | Date | null;
  scheduledEnd?: string | Date | null;
  /** Fallback: wiederkehrende Slots (day_of_week + HH:MM) */
  dayOfWeek?: number | null;
  startTime?: string | null;
  endTime?: string | null;
  childName?: string | null;
  totalPrice?: number | null;
}

export type BookingCardDensity = "compact" | "default";

interface BookingCardProps {
  booking: BookingCardData;
  viewerRole: "parent" | "sitter";
  density?: BookingCardDensity;
  highlight?: boolean;
  onClick?: () => void;
  /**
   * Ziel für den Kopf der Karte (Bild, Name, Zeit). Dann ist nur der Kopf ein Link,
   * die Karte bleibt ein <div>. Nutzen, wenn in der Karte eigene Knöpfe oder
   * Eingabefelder stehen: kein Knopf im Knopf, jedes Element bleibt für Screenreader
   * einzeln erreichbar. Hat Vorrang vor onClick.
   */
  href?: string;
  /** Footer-Slot für Buttons / Aktionen */
  actions?: ReactNode;
  /** Zusätzliche Hinweise zwischen Header und Footer (z. B. Notizen, Dual-Confirm) */
  children?: ReactNode;
  className?: string;
}

const fmt = (t?: string | null) => (t ? t.slice(0, 5) : "");

const renderTime = (b: BookingCardData): string => {
  if (b.scheduledStart) return formatBookingTimeRange(b.scheduledStart, b.scheduledEnd);
  if (b.dayOfWeek != null && b.startTime) {
    const day = DAYS[b.dayOfWeek] ?? "";
    return `${day} · ${fmt(b.startTime)}${b.endTime ? `–${fmt(b.endTime)} Uhr` : " Uhr"}`;
  }
  return "—";
};

const initials = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

const BookingCard = ({
  booking,
  viewerRole: _viewerRole,
  density = "default",
  highlight = false,
  onClick,
  href,
  actions,
  children,
  className,
}: BookingCardProps) => {
  const isCompact = density === "compact";
  const ganzeKarteKlickbar = Boolean(onClick) && !href;
  const Wrapper = ganzeKarteKlickbar ? "button" : "div";

  const kopfInhalt = (
    <>
      <div
        className={cn(
          "flex-shrink-0 rounded-full bg-muted text-muted-foreground font-semibold flex items-center justify-center overflow-hidden",
          isCompact ? "w-9 h-9 text-xs" : "w-11 h-11 text-sm",
        )}
      >
        {booking.counterpartAvatarUrl ? (
          <img
            src={booking.counterpartAvatarUrl}
            alt={booking.counterpartName}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials(booking.counterpartName)}</span>
        )}
      </div>

      <div className="min-w-0">
        <p
          className={cn(
            "font-semibold text-foreground truncate",
            isCompact ? "text-sm" : "text-base",
          )}
        >
          {booking.counterpartName}
        </p>
        <p
          className={cn(
            "flex items-center gap-1 text-muted-foreground",
            isCompact ? "text-xs mt-0.5" : "text-xs mt-1",
          )}
        >
          <Clock className={isCompact ? "w-3 h-3" : "w-3.5 h-3.5"} />
          {renderTime(booking)}
        </p>
        {!isCompact && booking.childName && (
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            Für {booking.childName}
          </p>
        )}
      </div>
    </>
  );

  return (
    <Wrapper
      type={ganzeKarteKlickbar ? "button" : undefined}
      onClick={ganzeKarteKlickbar ? onClick : undefined}
      className={cn(
        "w-full text-left rounded-xl border bg-card transition-colors",
        highlight ? "border-warning/50 bg-warning-muted/30" : "border-border",
        ganzeKarteKlickbar &&
          "hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isCompact ? "p-3" : "p-4",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        {href ? (
          <Link
            to={href}
            className="flex items-start gap-3 min-w-0 rounded-md hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {kopfInhalt}
          </Link>
        ) : (
          <div className="flex items-start gap-3 min-w-0">{kopfInhalt}</div>
        )}

        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <StatusBadge status={booking.status} size={isCompact ? "sm" : "sm"} />
          {!isCompact && booking.totalPrice != null && (
            <span className="text-xs font-medium text-foreground">
              {booking.totalPrice.toFixed(2)} €
            </span>
          )}
        </div>
      </div>

      {children && <div className={cn(isCompact ? "mt-2" : "mt-3")}>{children}</div>}

      {actions && (
        <div className={cn("flex flex-wrap gap-2", isCompact ? "mt-2" : "mt-3")}>
          {actions}
        </div>
      )}
    </Wrapper>
  );
};

export default BookingCard;
