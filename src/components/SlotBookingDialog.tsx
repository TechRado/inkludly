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
import { getTimeSlot, formatSlotTimes, resolveSlotBooking, type SlotBookingTimes } from "@/lib/timeSlots";
import { formatTimeRange } from "@/lib/timeRange";

const DAY_LABELS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

const describe = (r: SlotBookingTimes) =>
  `${DAY_LABELS[r.dayOfWeek]}, ${formatTimeRange(r.startTime, r.endTime, r.endsNextDay)} Uhr`;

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
  const slot = getTimeSlot(timeSlot);

  const [startTime, setStartTime] = useState(slot.start);
  const [endTime, setEndTime] = useState(slot.end);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const resolved = startTime && endTime ? resolveSlotBooking(slot, dayOfWeek, startTime, endTime) : null;

  const handleSubmit = async () => {
    if (!user) { toast.error("Bitte melde dich an."); return; }
    if (!resolved) { toast.error("Bitte gültige Zeiten innerhalb des Blocks wählen."); return; }

    setSubmitting(true);
    try {
      // 1. Insert booking — this is the source of truth. If it fails, abort everything.
      const { data: insertedBooking, error: bookErr } = await supabase
        .from("bookings")
        .insert({
          parent_id: user.id,
          sitter_profile_id: sitterProfileId,
          day_of_week: resolved.dayOfWeek,
          start_time: resolved.startTime,
          end_time: resolved.endTime,
          ends_next_day: resolved.endsNextDay,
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
            content: `📅 Terminanfrage: ${describe(resolved)}${message.trim() ? `\n\n${message.trim()}` : ""}\n\n→ Du kannst die Anfrage in deinem Dashboard annehmen oder ablehnen.`,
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
          body: `Neue Anfrage für ${describe(resolved)} — jetzt im Dashboard bestätigen.`,
          link: "/dashboard",
        });
      } catch (notifErr) {
        console.warn("Notification failed:", notifErr);
      }

      toast.success("Anfrage gesendet! Die Fachkraft wird benachrichtigt.");
      onOpenChange(false);
      setMessage("");
      setStartTime(slot.start);
      setEndTime(slot.end);
    } catch (e: any) {
      console.error("Unexpected booking error:", e);
      toast.error("Anfrage konnte nicht gesendet werden. Bitte versuche es erneut.");
    } finally {
      setSubmitting(false);
    }
  };

  // Native min/max can't express a range across midnight, so the night block
  // relies on resolveSlotBooking alone for validation.
  const timeBounds = slot.endsNextDay ? {} : { min: slot.start, max: slot.end };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-card max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-primary" />
            Terminanfrage senden
          </DialogTitle>
          <DialogDescription>
            {DAY_LABELS[dayOfWeek]}, {slot.label} ({formatSlotTimes(slot)} Uhr)
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs text-muted-foreground">Start</Label>
              <input
                type="time"
                value={startTime}
                {...timeBounds}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full mt-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Ende</Label>
              <input
                type="time"
                value={endTime}
                {...timeBounds}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full mt-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          {resolved && (resolved.endsNextDay || resolved.dayOfWeek !== dayOfWeek) && (
            <p className="text-xs text-muted-foreground">
              Wird eingetragen als: {describe(resolved)}
            </p>
          )}
          {!resolved && startTime && endTime && (
            <p className="text-xs text-destructive">
              Bitte wähle Zeiten zwischen {slot.start} und {slot.end} Uhr (Start vor Ende).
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
            disabled={submitting || !resolved}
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
