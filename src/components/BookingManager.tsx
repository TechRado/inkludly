import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { CalendarDays, CheckCircle2, XCircle, Clock, Loader2, MessageSquare } from "lucide-react";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

type BookingStatus = "pending" | "confirmed" | "rejected" | "completed" | "cancelled" | "no_show";

interface Booking {
  id: string;
  parent_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  message: string | null;
  response_note: string | null;
  created_at: string;
  parent_name?: string;
}

interface BookingManagerProps {
  sitterProfileId: string;
}

const BookingManager = ({ sitterProfileId }: BookingManagerProps) => {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseNote, setResponseNote] = useState("");
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchBookings();
  }, [sitterProfileId]);

  const fetchBookings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bookings")
      .select("*")
      .eq("sitter_profile_id", sitterProfileId)
      .order("created_at", { ascending: false });

    if (data) {
      // Fetch parent names
      const parentIds = [...new Set(data.map((b) => b.parent_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", parentIds.length > 0 ? parentIds : ["none"]);

      const enriched: Booking[] = data.map((b) => ({
        ...b,
        status: b.status as BookingStatus,
        parent_name: profiles?.find((p) => p.user_id === b.parent_id)?.full_name ?? "Unbekannt",
      }));
      setBookings(enriched);
    }
    setLoading(false);
  };

  const handleResponse = async (bookingId: string, status: "confirmed" | "rejected") => {
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ status, response_note: responseNote })
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: status === "confirmed" ? "Buchung bestätigt!" : "Buchung abgelehnt." });
      setRespondingId(null);
      setResponseNote("");
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleCancel = async (bookingId: string) => {
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ status: "cancelled" as any, response_note: "Vom Sitter storniert" })
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Buchung storniert." });
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleComplete = async (booking: Booking) => {
    setUpdating(true);
    const { data: sitterProfile } = await supabase
      .from("sitter_profiles")
      .select("hourly_rate")
      .eq("id", sitterProfileId)
      .single();

    const rate = sitterProfile?.hourly_rate ?? 0;
    const [sh, sm] = booking.start_time.split(":").map(Number);
    const [eh, em] = booking.end_time.split(":").map(Number);
    const hours = Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
    const total = hours * rate;

    const { error } = await supabase
      .from("bookings")
      .update({
        status: "completed" as any,
        hourly_rate_at_booking: rate,
        total_price: Math.round(total * 100) / 100,
      } as any)
      .eq("id", booking.id);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Einsatz abgeschlossen!", description: `${hours.toFixed(1)} Std. à ${rate.toFixed(2)} € = ${total.toFixed(2)} €` });
      fetchBookings();
    }
    setUpdating(false);
  };

  const fmt = (t: string) => t.slice(0, 5);

  const pending = bookings.filter((b) => b.status === "pending");
  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const handled = bookings.filter((b) => ["rejected", "completed", "cancelled", "no_show"].includes(b.status));

  const statusBadge: Record<BookingStatus, { text: string; class: string }> = {
    pending: { text: "Ausstehend", class: "text-yellow-600 bg-yellow-50" },
    confirmed: { text: "Bestätigt", class: "text-sage bg-sage/10" },
    rejected: { text: "Abgelehnt", class: "text-destructive bg-destructive/10" },
    completed: { text: "Abgeschlossen", class: "text-primary bg-primary/10" },
    cancelled: { text: "Storniert", class: "text-muted-foreground bg-muted" },
    no_show: { text: "Nicht erschienen", class: "text-destructive bg-destructive/10" },
  };

  if (loading) {
    return (
      <div className="bg-card rounded-xl p-6 border border-border flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-6 border border-border">
      <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
        <CalendarDays className="w-4 h-4 text-primary" />
        Buchungsanfragen
        {pending.length > 0 && (
          <span className="ml-auto bg-primary text-primary-foreground text-xs rounded-full w-6 h-6 flex items-center justify-center">
            {pending.length}
          </span>
        )}
      </h2>

      {bookings.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">Noch keine Buchungsanfragen erhalten.</p>
      ) : (
        <div className="space-y-6">
          {/* Pending */}
          {pending.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-foreground mb-2">Neue Anfragen</h3>
              <div className="space-y-3">
                {pending.map((b) => (
                  <div key={b.id} className="p-4 rounded-lg border border-yellow-200 bg-yellow-50/30 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">{b.parent_name}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {DAYS[b.day_of_week]} {fmt(b.start_time)} – {fmt(b.end_time)}
                        </p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge.pending.class}`}>
                        {statusBadge.pending.text}
                      </span>
                    </div>
                    {b.message && (
                      <div className="flex items-start gap-2 p-2 bg-background rounded text-xs text-muted-foreground">
                        <MessageSquare className="w-3 h-3 mt-0.5 flex-shrink-0" />
                        {b.message}
                      </div>
                    )}
                    {respondingId === b.id ? (
                      <div className="space-y-2">
                        <Textarea
                          placeholder="Optionale Antwort (z.B. Treffpunkt, Hinweise)..."
                          value={responseNote}
                          onChange={(e) => setResponseNote(e.target.value)}
                          rows={2}
                          maxLength={300}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => handleResponse(b.id, "confirmed")} disabled={updating}>
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Bestätigen
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleResponse(b.id, "rejected")} disabled={updating}>
                            <XCircle className="w-3.5 h-3.5 mr-1" /> Ablehnen
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => { setRespondingId(null); setResponseNote(""); }}>
                            Abbrechen
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => setRespondingId(b.id)}>Antworten</Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confirmed — ready to complete */}
          {confirmed.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-foreground mb-2">Bestätigte Einsätze</h3>
              <div className="space-y-2">
                {confirmed.map((b) => (
                  <div key={b.id} className="p-3 rounded-lg border border-sage/30 bg-sage/5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-medium text-foreground">{b.parent_name}</span>
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3" />
                          {DAYS[b.day_of_week]} {fmt(b.start_time)}–{fmt(b.end_time)}
                        </p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge.confirmed.class}`}>
                        <CheckCircle2 className="w-3 h-3 inline mr-1" />
                        {statusBadge.confirmed.text}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleComplete(b)}
                        disabled={updating}
                        className="border-primary/30 text-primary hover:bg-primary/5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        Einsatz abschließen
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCancel(b.id)}
                        disabled={updating}
                        className="border-destructive/30 text-destructive hover:bg-destructive/5"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Stornieren
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Handled (rejected + completed) */}
          {handled.length > 0 && (
            <div>
              <h3 className="text-sm font-medium text-foreground mb-2">Archiv</h3>
              <div className="space-y-2">
                {handled.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-3 rounded-lg bg-background border border-border text-sm">
                    <div>
                      <span className="font-medium text-foreground">{b.parent_name}</span>
                      <span className="text-muted-foreground ml-2">{DAYS[b.day_of_week]} {fmt(b.start_time)}–{fmt(b.end_time)}</span>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusBadge[b.status].class}`}>
                      {b.status === "confirmed" && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                      {b.status === "completed" && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                      {b.status === "rejected" && <XCircle className="w-3 h-3 inline mr-1" />}
                      {statusBadge[b.status].text}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BookingManager;
