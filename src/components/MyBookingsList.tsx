import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { CalendarDays, CheckCircle2, XCircle, Clock, Loader2, Ban, AlertTriangle } from "lucide-react";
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

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

type BookingStatus = "pending" | "confirmed" | "rejected" | "completed" | "cancelled" | "no_show";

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
}

interface MyBookingsListProps {
  parentId: string;
}

const MyBookingsList = ({ parentId }: MyBookingsListProps) => {
  const { toast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchBookings();
  }, [parentId]);

  const fetchBookings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bookings")
      .select("id, sitter_profile_id, day_of_week, start_time, end_time, status, response_note, created_at")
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

  const fmt = (t: string) => t.slice(0, 5);

  const statusBadge: Record<BookingStatus, { text: string; class: string; icon: typeof CheckCircle2 | null }> = {
    pending: { text: "Ausstehend", class: "text-yellow-600 bg-yellow-50", icon: null },
    confirmed: { text: "Bestätigt", class: "text-sage bg-sage/10", icon: CheckCircle2 },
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
              {/* Action buttons for pending bookings */}
              {b.status === "pending" && (
                <div className="mt-2">
                  <Button size="sm" variant="outline" onClick={() => handleCancel(b.id)} disabled={updating} className="text-xs">
                    <Ban className="w-3 h-3 mr-1" /> Stornieren
                  </Button>
                </div>
              )}
              {/* Action buttons for confirmed bookings */}
              {b.status === "confirmed" && (
                <div className="mt-2 flex gap-2">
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
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MyBookingsList;
