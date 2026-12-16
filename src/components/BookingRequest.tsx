import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { bookingWriteError } from "@/lib/bookingWriteError";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { CalendarDays, Clock, Loader2, CheckCircle2, XCircle } from "lucide-react";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

interface Slot {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  ends_next_day: boolean;
}

interface BookingRequestProps {
  sitterProfileId: string;
  sitterName: string;
  sitterUserId: string;
}

type BookingStatus = "pending" | "confirmed" | "rejected" | "completed" | "cancelled" | "no_show";

interface Booking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  response_note: string | null;
  created_at: string;
}

const BookingRequest = ({ sitterProfileId, sitterName, sitterUserId }: BookingRequestProps) => {
  const { user, roles } = useAuth();
  const { toast } = useToast();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const isParent = roles.includes("eltern");

  useEffect(() => {
    fetchSlots();
    if (user) fetchMyBookings();
  }, [sitterProfileId, user]);

  const fetchSlots = async () => {
    const { data } = await supabase
      .from("availability_slots")
      .select("id, day_of_week, start_time, end_time, ends_next_day")
      .eq("sitter_profile_id", sitterProfileId)
      .order("day_of_week");
    setSlots(data ?? []);
  };

  const fetchMyBookings = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("bookings")
      .select("id, day_of_week, start_time, end_time, status, response_note, created_at")
      .eq("sitter_profile_id", sitterProfileId)
      .eq("parent_id", user.id)
      .order("created_at", { ascending: false });
    setMyBookings((data as Booking[]) ?? []);
  };

  const handleRequest = async () => {
    if (!user || !selectedSlot) return;
    setSending(true);
    const { error } = await supabase.from("bookings").insert({
      parent_id: user.id,
      sitter_profile_id: sitterProfileId,
      day_of_week: selectedSlot.day_of_week,
      start_time: selectedSlot.start_time,
      end_time: selectedSlot.end_time,
      ends_next_day: selectedSlot.ends_next_day,
      message,
    });
    if (error) {
      toast({ title: "Fehler", description: bookingWriteError(error), variant: "destructive" });
    } else {
      toast({ title: "Anfrage gesendet!", description: `${sitterName} wird benachrichtigt.` });
      // Send in-app notification message to sitter
      try {
        // Find or create conversation
        const { data: existing } = await supabase
          .from("conversations")
          .select("id")
          .eq("parent_id", user.id)
          .eq("sitter_user_id", sitterUserId)
          .maybeSingle();

        let conversationId = existing?.id;
        if (!conversationId) {
          const { data: created } = await supabase
            .from("conversations")
            .insert({ parent_id: user.id, sitter_user_id: sitterUserId })
            .select("id")
            .single();
          conversationId = created?.id;
        }

        if (conversationId) {
          const dayName = DAYS[selectedSlot.day_of_week];
          const timeRange = `${fmt(selectedSlot.start_time)} – ${fmt(selectedSlot.end_time)}${selectedSlot.ends_next_day ? " (bis Folgetag)" : ""}`;
          const msgText = `📅 Neue Buchungsanfrage: ${dayName}, ${timeRange}${message ? `\n\nNachricht: ${message}` : ""}`;
          const { error: msgError } = await supabase.from("messages").insert({
            conversation_id: conversationId,
            sender_id: user.id,
            content: msgText,
          });
          if (msgError) console.error("Message insert error:", msgError);
        }
      } catch (e) {
        // Non-critical: don't block the booking flow
        console.error("Failed to send notification message:", e);
      }
      setDialogOpen(false);
      setMessage("");
      setSelectedSlot(null);
      fetchMyBookings();
    }
    setSending(false);
  };

  const fmt = (t: string) => t.slice(0, 5);

  const statusLabel: Record<BookingStatus, { text: string; class: string }> = {
    pending: { text: "Ausstehend", class: "text-yellow-600 bg-yellow-50" },
    confirmed: { text: "Bestätigt", class: "text-sage bg-sage/10" },
    rejected: { text: "Abgelehnt", class: "text-destructive bg-destructive/10" },
    completed: { text: "Abgeschlossen", class: "text-sage bg-sage/10" },
    cancelled: { text: "Storniert", class: "text-muted-foreground bg-muted" },
    no_show: { text: "Nicht erschienen", class: "text-destructive bg-destructive/10" },
  };

  if (slots.length === 0 || !isParent) return null;

  return (
    <div className="bg-card rounded-xl p-6 border border-border">
      <h2 className="font-heading font-semibold text-foreground mb-2 flex items-center gap-2">
        <CalendarDays className="w-4 h-4 text-primary" />
        Zeitslot buchen
      </h2>
      <p className="text-xs text-muted-foreground mb-4">
        Wähle einen verfügbaren Zeitslot und sende eine Buchungsanfrage.
      </p>

      <div className="space-y-2 mb-4">
        {slots.map((slot) => {
          const hasPending = myBookings.some(
            (b) => b.day_of_week === slot.day_of_week && b.start_time === slot.start_time && b.status === "pending"
          );
          return (
            <button
              key={slot.id}
              disabled={hasPending || !user}
              onClick={() => { setSelectedSlot(slot); setDialogOpen(true); }}
              className={`w-full flex items-center justify-between p-3 rounded-lg border text-sm transition-colors ${
                hasPending
                  ? "border-yellow-200 bg-yellow-50/50 cursor-not-allowed"
                  : "border-border hover:border-primary/30 hover:bg-primary/5 cursor-pointer"
              }`}
            >
              <span className="flex items-center gap-2">
                <span className="font-medium text-foreground w-6">{DAYS[slot.day_of_week]}</span>
                <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">{fmt(slot.start_time)} – {fmt(slot.end_time)}{slot.ends_next_day && " (+1 Tag)"}</span>
              </span>
              {hasPending ? (
                <span className="text-xs text-yellow-600">Angefragt</span>
              ) : (
                <span className="text-xs text-primary font-medium">Anfragen</span>
              )}
            </button>
          );
        })}
      </div>

      {/* My bookings for this sitter */}
      {myBookings.length > 0 && (
        <div className="border-t border-border pt-4">
          <h3 className="text-sm font-medium text-foreground mb-2">Meine Anfragen</h3>
          <div className="space-y-2">
            {myBookings.map((b) => (
              <div key={b.id} className="flex items-center justify-between p-2 rounded-lg bg-background text-sm">
                <span className="text-muted-foreground">
                  {DAYS[b.day_of_week]} {fmt(b.start_time)}–{fmt(b.end_time)}
                </span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusLabel[b.status].class}`}>
                  {b.status === "confirmed" && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                  {b.status === "rejected" && <XCircle className="w-3 h-3 inline mr-1" />}
                  {statusLabel[b.status].text}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buchungsanfrage senden</DialogTitle>
            <DialogDescription>
              {selectedSlot && (
                <>Zeitslot: <strong>{DAYS[selectedSlot.day_of_week]}, {fmt(selectedSlot.start_time)} – {fmt(selectedSlot.end_time)}</strong> bei {sitterName}</>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Textarea
              placeholder="Optionale Nachricht an die Fachkraft (z.B. besondere Hinweise, Name des Kindes)..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              maxLength={500}
            />
            <p className="text-xs text-muted-foreground">{message.length}/500 Zeichen</p>
            <p className="text-xs text-muted-foreground/80 leading-relaxed border-t border-border/50 pt-2">
              <strong>Hinweis:</strong> inkludly ist reiner Vermittler. Die Vergütung erfolgt im Rahmen einer Privatvereinbarung direkt zwischen Eltern und Sitter (Direktabrechnung zwischen den Parteien). Bitte beachtet die geltenden Bestimmungen zur Anmeldung von Minijobs und zur Versteuerung von Einkünften.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Abbrechen</Button>
            <Button onClick={handleRequest} disabled={sending}>
              {sending ? <><Loader2 className="w-4 h-4 animate-spin mr-2" />Senden...</> : "Anfrage senden"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BookingRequest;
