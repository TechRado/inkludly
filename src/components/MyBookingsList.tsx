import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { CalendarDays, CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

type BookingStatus = "pending" | "confirmed" | "rejected" | "completed";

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
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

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
    }
    setLoading(false);
  };

  const fmt = (t: string) => t.slice(0, 5);

  const statusBadge: Record<BookingStatus, { text: string; class: string; icon: typeof CheckCircle2 | null }> = {
    pending: { text: "Ausstehend", class: "text-yellow-600 bg-yellow-50", icon: null },
    confirmed: { text: "Bestätigt", class: "text-sage bg-sage/10", icon: CheckCircle2 },
    rejected: { text: "Abgelehnt", class: "text-destructive bg-destructive/10", icon: XCircle },
    completed: { text: "Abgeschlossen", class: "text-primary bg-primary/10", icon: CheckCircle2 },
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
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MyBookingsList;
