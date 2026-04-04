import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CalendarDays, Clock, MapPin, Baby, Loader2, CheckCircle2 } from "lucide-react";

const DAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

interface CompletedBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  total_price: number | null;
  hourly_rate_at_booking: number | null;
  created_at: string;
  counterpart_name: string;
  counterpart_city: string | null;
  child_name: string | null;
}

interface CompletedBookingsListProps {
  /** "sitter" shows parent/child info, "parent" shows sitter info */
  role: "sitter" | "parent";
  /** sitter_profile_id when role=sitter, user_id when role=parent */
  id: string;
}

const CompletedBookingsList = ({ role, id }: CompletedBookingsListProps) => {
  const [bookings, setBookings] = useState<CompletedBooking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCompleted();
  }, [id, role]);

  const fetchCompleted = async () => {
    setLoading(true);

    if (role === "sitter") {
      // Sitter sees completed bookings with parent + child info
      const { data } = await supabase
        .from("bookings")
        .select("id, day_of_week, start_time, end_time, total_price, hourly_rate_at_booking, created_at, parent_id")
        .eq("sitter_profile_id", id)
        .eq("status", "completed")
        .order("created_at", { ascending: false });

      if (data && data.length > 0) {
        const parentIds = [...new Set(data.map((b) => b.parent_id))];

        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name, city")
          .in("user_id", parentIds);

        const { data: children } = await supabase
          .from("children")
          .select("parent_id, first_name")
          .in("parent_id", parentIds);

        const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) ?? []);
        const childMap = new Map(children?.map((c) => [c.parent_id, c.first_name]) ?? []);

        setBookings(
          data.map((b) => {
            const prof = profileMap.get(b.parent_id);
            return {
              id: b.id,
              day_of_week: b.day_of_week,
              start_time: b.start_time,
              end_time: b.end_time,
              total_price: b.total_price,
              hourly_rate_at_booking: b.hourly_rate_at_booking,
              created_at: b.created_at,
              counterpart_name: prof?.full_name ?? "Unbekannt",
              counterpart_city: prof?.city ?? null,
              child_name: childMap.get(b.parent_id) ?? null,
            };
          })
        );
      } else {
        setBookings([]);
      }
    } else {
      // Parent sees completed bookings with sitter info
      const { data } = await supabase
        .from("bookings")
        .select(`
          id, day_of_week, start_time, end_time, total_price, hourly_rate_at_booking, created_at,
          sitter_profile_id,
          sitter_profiles!bookings_sitter_profile_id_fkey (
            profiles!sitter_profiles_profile_id_fkey ( full_name, city )
          )
        `)
        .eq("parent_id", id)
        .eq("status", "completed")
        .order("created_at", { ascending: false });

      if (data) {
        // Load children for this parent
        const { data: children } = await supabase
          .from("children")
          .select("first_name")
          .eq("parent_id", id)
          .limit(1);

        const childName = children?.[0]?.first_name ?? null;

        setBookings(
          data.map((b: any) => {
            const sitterProf = b.sitter_profiles?.profiles;
            return {
              id: b.id,
              day_of_week: b.day_of_week,
              start_time: b.start_time,
              end_time: b.end_time,
              total_price: b.total_price,
              hourly_rate_at_booking: b.hourly_rate_at_booking,
              created_at: b.created_at,
              counterpart_name: sitterProf?.full_name ?? "Unbekannt",
              counterpart_city: sitterProf?.city ?? null,
              child_name: childName,
            };
          })
        );
      } else {
        setBookings([]);
      }
    }

    setLoading(false);
  };

  const formatTime = (t: string) => t.slice(0, 5);

  const calcHours = (start: string, end: string) => {
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    return Math.max(0, (eh * 60 + em - sh * 60 - sm) / 60);
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (bookings.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-sage" />
            Abgeschlossene Einsätze
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">Noch keine abgeschlossenen Einsätze.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-sage" />
          Abgeschlossene Einsätze ({bookings.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {bookings.map((b) => {
          const hours = calcHours(b.start_time, b.end_time);
          return (
            <div
              key={b.id}
              className="border border-border rounded-lg p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-foreground">
                  {b.counterpart_name}
                </span>
                <Badge variant="outline" className="bg-sage/10 text-sage border-sage/30">
                  Abgeschlossen
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>{DAYS[b.day_of_week]}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {formatTime(b.start_time)} – {formatTime(b.end_time)} ({hours.toFixed(1)}h)
                  </span>
                </div>
                {b.counterpart_city && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{b.counterpart_city}</span>
                  </div>
                )}
                {b.child_name && (
                  <div className="flex items-center gap-1.5">
                    <Baby className="w-3.5 h-3.5" />
                    <span>{b.child_name}</span>
                  </div>
                )}
              </div>

              {b.total_price != null && (
                <div className="text-sm font-medium text-foreground pt-1 border-t border-border">
                  {b.total_price.toFixed(2)} € gesamt
                  {b.hourly_rate_at_booking != null && (
                    <span className="text-muted-foreground font-normal">
                      {" "}({b.hourly_rate_at_booking.toFixed(2)} €/h)
                    </span>
                  )}
                </div>
              )}

              <div className="text-xs text-muted-foreground">
                Erstellt am {new Date(b.created_at).toLocaleDateString("de-DE")}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
};

export default CompletedBookingsList;
