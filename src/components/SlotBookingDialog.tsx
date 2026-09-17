import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, CalendarCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import type { TimeSlotType } from "@/components/TimeSlotGrid";

const DAY_LABELS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

const SLOT_BOUNDS: Record<TimeSlotType, { min: string; max: string; label: string; overnight?: boolean }> = {
  vormittags: { min: "08:00", max: "12:00", label: "Vormittags (08–12 Uhr)" },
  nachmittags: { min: "12:00", max: "18:00", label: "Nachmittags (12–18 Uhr)" },
  abends: { min: "18:00", max: "23:00", label: "Abends (18–23 Uhr)" },
  nachts: { min: "23:00", max: "07:00", label: "Nachts (23–07 Uhr, Folgetag)", overnight: true },
};

interface SlotBookingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dayOfWeek: number;
  timeSlot: TimeSlotType;
  sitterProfileId: string;
  sitterName: string;
  sitterUserId: string;
}

const SlotBookingDialog = ({
  open, onOpenChange, dayOfWeek, timeSlot,
  sitterProfileId, sitterName, sitterUserId,
}: SlotBookingDialogProps) => {
  const { user } = useAuth();
  const bounds = SLOT_BOUNDS[timeSlot];

  const [startTime, setStartTime] = useState(bounds.min);
  const [endTime, setEndTime] = useState(bounds.max);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const durationHours =
    (toMinutes(endTime) + (bounds.overnight ? 24 * 60 : 0) - toMinutes(startTime)) / 60;

  const isValid = bounds.overnight
    ? startTime >= bounds.min && endTime <= bounds.max // end liegt am Folgetag
    : startTime >= bounds.min && endTime <= bounds.max && startTime < endTime;

  const handleSubmit = async () => {
    if (!user) { toast.error("Bitte melde dich an."); return; }
    if (!isValid) { toast.error("Bitte gültige Zeiten innerhalb des Blocks wählen."); return; }

    setSubmitting(true);
    try {
      // 1. Insert booking — this is the source of truth. If it fails, abort everything.
      const { data: insertedBooking, error: bookErr } = await supabase
        .from("bookings")
        .insert({
          parent_id: user.id,
          sitter_profile_id: sitterProfileId,
          day_of_week: dayOfWeek,
          start_time: startTime,
          end_time: endTime,
          ends_next_day: bounds.overnight === true,
          message: message.trim() || null,
          status: "pending" as const,
        })
        .select("id")
        .single();

      if (bookErr || !insertedBooking) {
        console.error("Booking insert failed:", bookErr);
        toast.error(
          bookErr?.message?.includes("row-level security")
            ? "Anfrage konnte nicht gespeichert werden. Bitte melde dich erneut an."
            : `Anfrage konnte nicht gesendet werden: ${bookErr?.message ?? "Unbekannter Fehler"}`
        );
        setSubmitting(false);
        return;
      }

      // 2. Auto chat message (only after successful booking)
      try {
        let convId: string | null = null;
        const { data: existing } = await supabase
          .from("conversations").select("id")
          .eq("parent_id", user.id).eq("sitter_user_id", sitterUserId)
          .maybeSingle();

        if (existing) {
          convId = existing.id;
        } else {
          const { data: newConv, error: convErr } = await supabase
            .from("conversations").insert({ parent_id: user.id, sitter_user_id: sitterUserId })
            .select("id").single();
          if (!convErr && newConv) convId = newConv.id;
        }

        if (convId) {
          await supabase.from("messages").insert({
            conversation_id: convId,
            sender_id: user.id,
            content: `📅 Terminanfrage: ${DAY_LABELS[dayOfWeek]}, ${startTime}–${endTime} Uhr${bounds.overnight ? " (bis Folgetag)" : ""}${message.trim() ? `\n\n${message.trim()}` : ""}\n\n→ Du kannst die Anfrage in deinem Dashboard annehmen oder ablehnen.`,
          });
        }
      } catch (chatErr) {
        // Chat message is optional — don't block booking
        console.warn("Chat notification failed:", chatErr);
      }

      // 3. In-App notification for sitter
      try {
        await supabase.from("notifications" as any).insert({
          user_id: sitterUserId,
          title: "Neue Buchungsanfrage 📅",
          body: `Neue Anfrage für ${DAY_LABELS[dayOfWeek]}, ${startTime}–${endTime} Uhr${bounds.overnight ? " (bis Folgetag)" : ""} — jetzt im Dashboard bestätigen.`,
          link: "/dashboard",
        });
      } catch (notifErr) {
        console.warn("Notification failed:", notifErr);
      }

      toast.success("Anfrage gesendet! Die Fachkraft wird benachrichtigt.");
      onOpenChange(false);
      setMessage("");
      setStartTime(bounds.min);
      setEndTime(bounds.max);
    } catch (e: any) {
      console.error("Unexpected booking error:", e);
      toast.error("Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-card max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-primary" />
            Terminanfrage senden
          </DialogTitle>
          <DialogDescription>
            {DAY_LABELS[dayOfWeek]}, {bounds.label}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">Start</Label>
              <input
                type="time"
                value={startTime}
                min={bounds.min}
                max={bounds.max}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full mt-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Ende</Label>
              <input
                type="time"
                value={endTime}
                min={bounds.min}
                max={bounds.max}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full mt-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          {!isValid && startTime && endTime && (
            <p className="text-xs text-destructive">
              Bitte wähle Zeiten zwischen {bounds.min} und {bounds.max} Uhr (Start vor Ende).
            </p>
          )}

          {isValid && (
            <p className="text-xs text-muted-foreground">
              Dauer: {durationHours.toFixed(2).replace(".", ",")} Std.
              {bounds.overnight && " (Ende am Folgetag)"}
            </p>
          )}

          <div>
            <Label className="text-xs text-muted-foreground">Nachricht an {sitterName} (optional)</Label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 500))}
              placeholder="z.B. Besondere Hinweise zum Kind..."
              className="mt-1 rounded-lg text-sm"
              rows={3}
            />
            <p className="text-xs text-muted-foreground text-right mt-1">{message.length}/500</p>
          </div>

          <Button
            onClick={handleSubmit}
            disabled={submitting || !isValid}
            className="w-full py-5 rounded-xl font-bold"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
            Verbindliche Anfrage senden
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SlotBookingDialog;
