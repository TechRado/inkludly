import { motion } from "framer-motion";
import { Send, CheckCircle2, Play, FileSignature, XCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BookingStatus } from "@/lib/bookingStatus";

export interface TimelineBooking {
  status: BookingStatus;
  created_at: string;
  /** Sitter has accepted the request (status moved past pending) */
  accepted_at?: string | null;
  /** When the actual session started */
  actual_start?: string | null;
  /** When the actual session ended */
  actual_end?: string | null;
  parent_confirmed_at?: string | null;
  sitter_confirmed_at?: string | null;
  counterpart_name?: string | null;
}

type StepState = "done" | "active" | "inactive" | "error";

interface Step {
  number: number;
  title: string;
  description: string;
  state: StepState;
  timestamp?: string | null;
  icon: typeof Send;
}

const fmtDate = (iso?: string | null): string | null => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("de-DE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d) + " Uhr";
};

/**
 * Visualisiert den Buchungs-Lebenszyklus in 4 Schritten – angepasst an das
 * bestehende Schema: pending → confirmed → active/completed → beidseitig
 * gegengezeichnet (parent_confirmed_at + sitter_confirmed_at).
 */
const BookingStatusTimeline = ({ booking }: { booking: TimelineBooking }) => {
  const { status } = booking;
  const isClosed = status === "rejected" || status === "cancelled" || status === "no_show";
  const counterpart = booking.counterpart_name ?? "Die Fachkraft";

  const acceptedDone = ["confirmed", "active", "completed"].includes(status);
  const sessionDone = status === "completed";
  const bothSigned = !!booking.parent_confirmed_at && !!booking.sitter_confirmed_at;

  const steps: Step[] = [
    {
      number: 1,
      title: "Anfrage gesendet",
      description: "Die Fachkraft wird benachrichtigt.",
      state: "done",
      timestamp: booking.created_at,
      icon: Send,
    },
    {
      number: 2,
      title: "Fachkraft antwortet",
      description: isClosed
        ? status === "rejected"
          ? "Anfrage wurde abgelehnt."
          : "Buchung beendet."
        : acceptedDone
          ? `${counterpart} hat zugesagt.`
          : "Warten auf Antwort…",
      state: isClosed && !acceptedDone
        ? "error"
        : acceptedDone
          ? "done"
          : status === "pending"
            ? "active"
            : "inactive",
      timestamp: booking.accepted_at,
      icon: CheckCircle2,
    },
    {
      number: 3,
      title: "Einsatz durchgeführt",
      description: sessionDone
        ? "Betreuung abgeschlossen."
        : status === "active"
          ? "Einsatz läuft gerade…"
          : status === "confirmed"
            ? "Termin steht – wir sehen uns dann."
            : "Findet nach Bestätigung statt.",
      state: sessionDone
        ? "done"
        : status === "active"
          ? "active"
          : status === "confirmed"
            ? "active"
            : "inactive",
      timestamp: booking.actual_end ?? booking.actual_start,
      icon: Play,
    },
    {
      number: 4,
      title: "Zeiten gegengezeichnet",
      description: bothSigned
        ? "Beide Seiten haben bestätigt – abrechnungsfähig."
        : sessionDone
          ? booking.parent_confirmed_at
            ? "Warten auf Bestätigung der Fachkraft…"
            : booking.sitter_confirmed_at
              ? "Bitte Zeiten gegenzeichnen."
              : "Beide Seiten müssen die Zeiten bestätigen."
          : "Folgt nach dem Einsatz.",
      state: bothSigned
        ? "done"
        : sessionDone
          ? "active"
          : "inactive",
      timestamp: bothSigned
        ? (booking.parent_confirmed_at && booking.sitter_confirmed_at
            ? (booking.parent_confirmed_at > booking.sitter_confirmed_at
                ? booking.parent_confirmed_at
                : booking.sitter_confirmed_at)
            : null)
        : null,
      icon: FileSignature,
    },
  ];

  return (
    <div className="relative">
      <div
        aria-hidden
        className="absolute left-[1.4rem] top-6 bottom-6 w-px bg-border"
      />
      <ol className="space-y-5">
        {steps.map((step, i) => (
          <motion.li
            key={step.number}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.06 }}
            className="relative pl-14"
          >
            <StepDot state={step.state} Icon={step.icon} />
            <div
              className={cn(
                "rounded-lg border p-3 transition-colors",
                step.state === "done" && "bg-success-muted/40 border-success/30",
                step.state === "active" && "bg-info-muted/50 border-info/40 ring-1 ring-info/30",
                step.state === "error" && "bg-danger-muted/40 border-destructive/30",
                step.state === "inactive" && "bg-muted/40 border-border",
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3
                  className={cn(
                    "text-sm font-semibold",
                    step.state === "done" && "text-success",
                    step.state === "active" && "text-info",
                    step.state === "error" && "text-destructive",
                    step.state === "inactive" && "text-muted-foreground",
                  )}
                >
                  {step.number}. {step.title}
                </h3>
                {step.timestamp && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {fmtDate(step.timestamp)}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{step.description}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
};

const StepDot = ({ state, Icon }: { state: StepState; Icon: typeof Send }) => (
  <span
    aria-hidden
    className={cn(
      "absolute left-0 top-2 flex h-11 w-11 items-center justify-center rounded-full border-2 bg-background",
      state === "done" && "border-success text-success",
      state === "active" && "border-info text-info",
      state === "error" && "border-destructive text-destructive",
      state === "inactive" && "border-border text-muted-foreground",
    )}
  >
    {state === "done" ? (
      <Check className="h-5 w-5" />
    ) : state === "error" ? (
      <XCircle className="h-5 w-5" />
    ) : (
      <Icon className={cn("h-5 w-5", state === "active" && "animate-pulse")} />
    )}
  </span>
);

export default BookingStatusTimeline;
