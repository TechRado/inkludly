import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CalendarDays, CheckCircle2, XCircle, Clock, Loader2, Ban, AlertTriangle, Play, Square } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

type BookingStatus = "pending" | "confirmed" | "rejected" | "completed" | "cancelled" | "no_show" | "active";

interface Booking {
  id: string;
  sitter_profile_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  response_note: string | null;
  created_at: string;
  sitter_name?: string;
  actual_start?: string | null;
  actual_end?: string | null;
  billing_type?: string | null;
  parent_started_at?: string | null;
  sitter_started_at?: string | null;
  parent_ended_at?: string | null;
  sitter_ended_at?: string | null;
}

interface MyBookingsListProps {
  parentId: string;
}

const MyBookingsList = ({ parentId }: MyBookingsListProps) => {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [billingDialogBookingId, setBillingDialogBookingId] = useState<string | null>(null);
  const [billingType, setBillingType] = useState<string>("verhinderungspflege");

  useEffect(() => {
    fetchBookings();
  }, [parentId]);

  const fetchBookings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bookings")
      .select("id, sitter_profile_id, day_of_week, start_time, end_time, status, response_note, created_at, actual_start, actual_end, billing_type, parent_started_at, sitter_started_at, parent_ended_at, sitter_ended_at")
      .eq("parent_id", parentId)
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const sitterIds = [...new Set(data.map((b) => b.sitter_profile_id))];
      const { data: sitterProfiles } = await supabase
        .from("sitter_profiles")
        .select("id, profiles!sitter_profiles_profile_id_fkey(full_name)")
        .in("id", sitterIds);

      const enriched: Booking[] = data.map((b) => {
        const sp = sitterProfiles?.find((s) => s.id === b.sitter_profile_id);
        const profile = sp?.profiles as unknown as { full_name: string } | null;
        return {
          ...b,
          status: b.status as BookingStatus,
          sitter_name: profile?.full_name ?? "Unbekannt",
        };
      });
      setBookings(enriched);
    } else {
      setBookings([]);
    }
    setLoading(false);
  };

  const handleCancel = async (bookingId: string) => {
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ status: "cancelled" as any })
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Buchung storniert." });
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleNoShow = async (bookingId: string) => {
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ status: "no_show" as any })
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Als nicht erschienen markiert.", description: "Dies wirkt sich auf die Zuverlässigkeitswertung der Fachkraft aus." });
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleStartSession = async (bookingId: string) => {
    setUpdating(true);
    // Get current booking state
    const booking = bookings.find((b) => b.id === bookingId);
    const sitterAlreadyStarted = !!booking?.sitter_started_at;

    const updateData: any = { parent_started_at: new Date().toISOString() };
    if (sitterAlreadyStarted) {
      updateData.status = "active";
      updateData.actual_start = new Date().toISOString();
    }

    const { error } = await supabase
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      if (sitterAlreadyStarted) {
        toast({ title: "Einsatz gestartet! ⏱️", description: "Beide Seiten haben bestätigt – die Zeit wird erfasst." });
      } else {
        toast({ title: "Start bestätigt ✓", description: "Warte auf Bestätigung der Fachkraft." });
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleEndSession = async (bookingId: string) => {
    setUpdating(true);
    const booking = bookings.find((b) => b.id === bookingId);
    const sitterAlreadyEnded = !!booking?.sitter_ended_at;

    const updateData: any = { parent_ended_at: new Date().toISOString() };
    if (sitterAlreadyEnded) {
      updateData.status = "completed";
      updateData.actual_end = new Date().toISOString();
    }

    const { error } = await supabase
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      if (sitterAlreadyEnded) {
        toast({ title: "Einsatz beendet! ✅", description: "Beide Seiten haben bestätigt – Einsatz ist abrechnungsfähig." });
        setBillingDialogBookingId(bookingId);
      } else {
        toast({ title: "Ende bestätigt ✓", description: "Warte auf Bestätigung der Fachkraft." });
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleSaveBillingType = async () => {
    if (!billingDialogBookingId) return;
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ billing_type: billingType } as any)
      .eq("id", billingDialogBookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Abrechnungsart gespeichert." });
      setBillingDialogBookingId(null);
      fetchBookings();
    }
    setUpdating(false);
  };

  const fmt = (t: string) => t.slice(0, 5);

  const formatDuration = (start: string | null | undefined, end: string | null | undefined) => {
    if (!start) return null;
    const s = new Date(start);
    const e = end ? new Date(end) : new Date();
    const diffMs = e.getTime() - s.getTime();
    const hours = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    return `${hours}h ${mins}min`;
  };

  const statusBadge: Record<BookingStatus, { text: string; class: string; icon: typeof CheckCircle2 | null }> = {
    pending: { text: "Ausstehend", class: "text-yellow-600 bg-yellow-50", icon: null },
    confirmed: { text: "Bestätigt", class: "text-sage bg-sage/10", icon: CheckCircle2 },
    active: { text: "Laufend", class: "text-blue-600 bg-blue-50", icon: Play },
    rejected: { text: "Abgelehnt", class: "text-destructive bg-destructive/10", icon: XCircle },
    completed: { text: "Abgeschlossen", class: "text-primary bg-primary/10", icon: CheckCircle2 },
    cancelled: { text: "Storniert", class: "text-muted-foreground bg-muted", icon: Ban },
    no_show: { text: "Nicht erschienen", class: "text-destructive bg-destructive/10", icon: AlertTriangle },
  };

  if (loading) {
    return (
      <div className="bg-card rounded-xl p-6 border border-border flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (bookings.length === 0) return null;

  return (
    <div className="bg-card rounded-xl p-6 border border-border">
      <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
        <CalendarDays className="w-4 h-4 text-primary" />
        Meine Buchungen
      </h2>
      <div className="space-y-3">
        {bookings.map((b) => {
          const badge = statusBadge[b.status];
          const Icon = badge.icon;
          const parentStarted = !!b.parent_started_at;
          const sitterStarted = !!b.sitter_started_at;
          const parentEnded = !!b.parent_ended_at;
          const sitterEnded = !!b.sitter_ended_at;

          return (
            <div key={b.id} className="p-3 rounded-lg border border-border bg-background">
              <div className="flex items-center justify-between">
                <div>
                  <Link
                    to={`/fachkraft/${b.sitter_profile_id}`}
                    className="text-sm font-medium text-foreground hover:text-primary transition-colors"
                  >
                    {b.sitter_name}
                  </Link>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    {DAYS[b.day_of_week]} {fmt(b.start_time)} – {fmt(b.end_time)}
                  </p>
                  {b.status === "active" && b.actual_start && (
                    <p className="text-xs text-blue-600 font-medium mt-0.5">
                      ⏱️ Läuft seit: {formatDuration(b.actual_start, null)}
                    </p>
                  )}
                  {b.status === "completed" && b.actual_start && b.actual_end && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Tatsächlich: {formatDuration(b.actual_start, b.actual_end)}
                    </p>
                  )}
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${badge.class}`}>
                  {Icon && <Icon className="w-3 h-3 inline mr-1" />}
                  {badge.text}
                </span>
              </div>
              {b.response_note && b.status !== "pending" && (
                <p className="text-xs text-muted-foreground mt-2 pl-1 border-l-2 border-border">
                  {b.response_note}
                </p>
              )}

              {/* Pending: Stornieren */}
              {b.status === "pending" && (
                <div className="mt-2">
                  <Button size="sm" variant="outline" onClick={() => handleCancel(b.id)} disabled={updating} className="text-xs">
                    <Ban className="w-3 h-3 mr-1" /> Stornieren
                  </Button>
                </div>
              )}

              {/* Confirmed: Einsatz starten (dual) + Stornieren + Nicht erschienen */}
              {b.status === "confirmed" && (
                <div className="mt-2 space-y-2">
                  {/* Dual-confirmation status */}
                  {sitterStarted && !parentStarted && (
                    <p className="text-xs text-emerald-600 font-medium">✅ Fachkraft hat gestartet — jetzt du!</p>
                  )}
                  {parentStarted && !sitterStarted && (
                    <p className="text-xs text-amber-600 font-medium">⏳ Warte auf Bestätigung der Fachkraft…</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {!parentStarted && (
                      <Button
                        size="sm"
                        onClick={() => handleStartSession(b.id)}
                        disabled={updating}
                        className="text-xs bg-blue-500 hover:bg-blue-600 text-white"
                      >
                        <Play className="w-3 h-3 mr-1" /> Einsatz starten
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => handleCancel(b.id)} disabled={updating} className="text-xs">
                      <Ban className="w-3 h-3 mr-1" /> Stornieren
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="outline" disabled={updating} className="text-xs border-destructive/30 text-destructive hover:bg-destructive/5">
                          <AlertTriangle className="w-3 h-3 mr-1" /> Nicht erschienen
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Fachkraft als nicht erschienen melden?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Diese Aktion wirkt sich negativ auf die Zuverlässigkeitswertung der Fachkraft aus und kann nicht rückgängig gemacht werden.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleNoShow(b.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Ja, als nicht erschienen melden
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              )}

              {/* Active: Einsatz beenden (dual) */}
              {b.status === "active" && (
                <div className="mt-2 space-y-2">
                  {sitterEnded && !parentEnded && (
                    <p className="text-xs text-emerald-600 font-medium">✅ Fachkraft hat beendet — jetzt du!</p>
                  )}
                  {parentEnded && !sitterEnded && (
                    <p className="text-xs text-amber-600 font-medium">⏳ Warte auf Bestätigung der Fachkraft…</p>
                  )}
                  {!parentEnded && (
                    <Button
                      size="sm"
                      onClick={() => handleEndSession(b.id)}
                      disabled={updating}
                      className="text-xs bg-emerald-500 hover:bg-emerald-600 text-white"
                    >
                      <Square className="w-3 h-3 mr-1" /> Einsatz beenden
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Billing Type Dialog */}
      <Dialog open={!!billingDialogBookingId} onOpenChange={(open) => { if (!open) { setBillingDialogBookingId(null); fetchBookings(); } }}>
        <DialogContent className="rounded-2xl max-w-sm">
          <DialogHeader>
            <DialogTitle>Abrechnungsart wählen</DialogTitle>
            <DialogDescription>Wie soll dieser Einsatz abgerechnet werden?</DialogDescription>
          </DialogHeader>
          <RadioGroup value={billingType} onValueChange={setBillingType} className="space-y-3">
            <div className="flex items-start space-x-3 p-3 rounded-lg border border-border hover:bg-accent/50 cursor-pointer">
              <RadioGroupItem value="verhinderungspflege" id="vhp" className="mt-0.5" />
              <Label htmlFor="vhp" className="cursor-pointer">
                <p className="font-medium text-sm">Verhinderungspflege</p>
                <p className="text-xs text-muted-foreground">Abrechnung über § 39 SGB XI</p>
              </Label>
            </div>
            <div className="flex items-start space-x-3 p-3 rounded-lg border border-border hover:bg-accent/50 cursor-pointer">
              <RadioGroupItem value="privat" id="privat" className="mt-0.5" />
              <Label htmlFor="privat" className="cursor-pointer">
                <p className="font-medium text-sm">Privat gezahlt</p>
                <p className="text-xs text-muted-foreground">Keine Einreichung bei der Kasse</p>
              </Label>
            </div>
          </RadioGroup>
          <Button onClick={handleSaveBillingType} disabled={updating} className="w-full mt-2">
            Speichern
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MyBookingsList;
