import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ParentLayout from "@/components/ParentLayout";
import { ArrowLeft, Loader2, Clock, CheckCircle2, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Ban } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

interface UpcomingBooking {
  id: string;
  sitter_profile_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: "pending" | "confirmed";
  sitter_name: string;
}

const Termine = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [bookings, setBookings] = useState<UpcomingBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    fetchTermine();
  }, [user, authLoading]);

  const fetchTermine = async () => {
    if (!user) return;
    setLoading(true);

    const { data } = await supabase
      .from("bookings")
      .select("id, sitter_profile_id, day_of_week, start_time, end_time, status")
      .eq("parent_id", user.id)
      .in("status", ["pending", "confirmed"])
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      const sitterIds = [...new Set(data.map((b) => b.sitter_profile_id))];
      const { data: sitterProfiles } = await supabase
        .from("sitter_profiles")
        .select("id, profiles!sitter_profiles_profile_id_fkey(full_name)")
        .in("id", sitterIds);

      const enriched: UpcomingBooking[] = data.map((b) => {
        const sp = sitterProfiles?.find((s) => s.id === b.sitter_profile_id);
        const profile = sp?.profiles as unknown as { full_name: string } | null;
        return {
          ...b,
          status: b.status as "pending" | "confirmed",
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
      fetchTermine();
    }
    setUpdating(false);
  };

  const fmt = (t: string) => t.slice(0, 5);

  if (authLoading || loading) {
    return (
      <ParentLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </ParentLayout>
    );
  }

  return (
    <ParentLayout>
      <div className="container mx-auto px-4 max-w-lg">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="w-4 h-4" /> Zurück
        </Link>
        <h1 className="font-heading text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
          <CalendarDays className="w-6 h-6 text-primary" />
          Anstehende Termine
        </h1>

        {bookings.length === 0 ? (
          <div className="bg-card rounded-xl p-8 border border-border text-center">
            <p className="text-muted-foreground">Keine anstehenden Termine.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div key={b.id} className="p-4 rounded-xl border border-border bg-card">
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
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    b.status === "confirmed" ? "text-sage bg-sage/10" : "text-yellow-600 bg-yellow-50"
                  }`}>
                    {b.status === "confirmed" && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                    {b.status === "confirmed" ? "Bestätigt" : "Ausstehend"}
                  </span>
                </div>
                <div className="mt-2">
                  <Button size="sm" variant="outline" onClick={() => handleCancel(b.id)} disabled={updating} className="text-xs">
                    <Ban className="w-3 h-3 mr-1" /> Stornieren
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </ParentLayout>
  );
};

export default Termine;
