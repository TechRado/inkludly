import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Baby, Loader2, CheckCircle2, Search, Filter, Undo2 } from "lucide-react";
import StarRating from "@/components/StarRating";
import BookingCard from "@/components/booking/BookingCard";
import { toast } from "sonner";
import { bookingWriteError } from "@/lib/bookingWriteError";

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
  sitter_profile_id: string;
  parent_confirmed_at?: string | null;
  sitter_confirmed_at?: string | null;
  parent_completion_confirmed_at?: string | null;
}

interface Review {
  booking_id: string;
  rating: number;
  comment: string;
}

interface CompletedBookingsListProps {
  role: "sitter" | "parent";
  id: string;
}

type TimePeriod = "all" | "7d" | "30d" | "90d" | "365d";

const TIME_PERIOD_LABELS: Record<TimePeriod, string> = {
  all: "Alle",
  "7d": "Letzte 7 Tage",
  "30d": "Letzte 30 Tage",
  "90d": "Letzte 90 Tage",
  "365d": "Letztes Jahr",
};

const CompletedBookingsList = ({ role, id }: CompletedBookingsListProps) => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<CompletedBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("all");
  const [reviews, setReviews] = useState<Map<string, Review>>(new Map());
  const [pendingRatings, setPendingRatings] = useState<Map<string, { rating: number; comment: string }>>(new Map());
  const [savingReview, setSavingReview] = useState<string | null>(null);
  const [cancelledBookingIds, setCancelledBookingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchCompleted();
  }, [id, role]);

  const fetchCompleted = async () => {
    setLoading(true);

    if (role === "sitter") {
      const { data } = await supabase
        .from("bookings")
        .select("id, day_of_week, start_time, end_time, total_price, hourly_rate_at_booking, created_at, parent_id, sitter_profile_id")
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

        const mapped = data.map((b) => {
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
            sitter_profile_id: b.sitter_profile_id,
          };
        });
        setBookings(mapped);
        await fetchReviews(mapped.map((b) => b.id));
      } else {
        setBookings([]);
      }
    } else {
      const { data } = await supabase
        .from("bookings")
        .select(`
          id, day_of_week, start_time, end_time, total_price, hourly_rate_at_booking, created_at,
          sitter_profile_id, parent_confirmed_at, sitter_confirmed_at, parent_completion_confirmed_at,
          sitter_profiles!bookings_sitter_profile_id_fkey (
            profiles!sitter_profiles_profile_id_fkey ( full_name, city )
          )
        `)
        .eq("parent_id", id)
        .eq("status", "completed")
        .order("created_at", { ascending: false });

      if (data) {
        const { data: children } = await supabase
          .from("children")
          .select("first_name")
          .eq("parent_id", id)
          .limit(1);
        const childName = children?.[0]?.first_name ?? null;

        const mapped = data.map((b: any) => {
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
            sitter_profile_id: b.sitter_profile_id,
            parent_confirmed_at: b.parent_confirmed_at,
            sitter_confirmed_at: b.sitter_confirmed_at,
            parent_completion_confirmed_at: b.parent_completion_confirmed_at,
          };
        });
        setBookings(mapped);
        await fetchReviews(mapped.map((b) => b.id));
      } else {
        setBookings([]);
      }
    }

    setLoading(false);
  };

  const fetchReviews = async (bookingIds: string[]) => {
    if (bookingIds.length === 0) return;
    const { data } = await supabase
      .from("reviews")
      .select("booking_id, rating, comment")
      .in("booking_id", bookingIds);
    if (data) {
      const map = new Map<string, Review>();
      data.forEach((r: any) => map.set(r.booking_id, r));
      setReviews(map);
    }

    // Load cancellations for these bookings (sitter sees "Wieder offen" badge)
    const { data: cancels } = await supabase
      .from("billing_cancellations" as never)
      .select("source_id")
      .eq("source_type", "booking")
      .in("source_id", bookingIds);
    if (cancels) {
      setCancelledBookingIds(
        new Set((cancels as { source_id: string }[]).map((c) => c.source_id)),
      );
    }
  };

  const handleSaveReview = async (booking: CompletedBooking) => {
    const pending = pendingRatings.get(booking.id);
    if (!pending || pending.rating === 0) return;

    setSavingReview(booking.id);
    const existing = reviews.get(booking.id);

    if (existing) {
      const { error } = await supabase
        .from("reviews")
        .update({ rating: pending.rating, comment: pending.comment })
        .eq("booking_id", booking.id);
      if (error) {
        toast.error("Bewertung konnte nicht aktualisiert werden.");
      } else {
        toast.success("Bewertung aktualisiert!");
        setReviews((prev) => new Map(prev).set(booking.id, { booking_id: booking.id, rating: pending.rating, comment: pending.comment }));
        setPendingRatings((prev) => { const n = new Map(prev); n.delete(booking.id); return n; });
      }
    } else {
      const { error } = await supabase
        .from("reviews")
        .insert({
          booking_id: booking.id,
          parent_id: id,
          sitter_profile_id: booking.sitter_profile_id,
          rating: pending.rating,
          comment: pending.comment,
        });
      if (error) {
        toast.error(bookingWriteError(error));
      } else {
        toast.success("Bewertung gespeichert!");
        setReviews((prev) => new Map(prev).set(booking.id, { booking_id: booking.id, rating: pending.rating, comment: pending.comment }));
        setPendingRatings((prev) => { const n = new Map(prev); n.delete(booking.id); return n; });
      }
    }
    setSavingReview(null);
  };

  const getPendingOrReview = (bookingId: string) => {
    const pending = pendingRatings.get(bookingId);
    const existing = reviews.get(bookingId);
    return {
      rating: pending?.rating ?? existing?.rating ?? 0,
      comment: pending?.comment ?? existing?.comment ?? "",
      hasExisting: !!existing,
      hasPending: !!pending,
    };
  };

  const filteredBookings = useMemo(() => {
    let result = bookings;

    // Time period filter
    if (timePeriod !== "all") {
      const days = parseInt(timePeriod);
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - days);
      result = result.filter((b) => new Date(b.created_at) >= cutoff);
    }

    // Name search filter
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      result = result.filter(
        (b) =>
          b.counterpart_name.toLowerCase().includes(term) ||
          b.child_name?.toLowerCase().includes(term) ||
          b.counterpart_city?.toLowerCase().includes(term)
      );
    }

    return result;
  }, [bookings, timePeriod, searchTerm]);

  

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
          Abgeschlossene Einsätze ({filteredBookings.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filter controls */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={role === "sitter" ? "Eltern oder Kind suchen…" : "Betreuer:in suchen…"}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={timePeriod} onValueChange={(v) => setTimePeriod(v as TimePeriod)}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <Filter className="w-4 h-4 mr-2 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(TIME_PERIOD_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key}>{label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {filteredBookings.length === 0 ? (
          <p className="text-muted-foreground text-sm text-center py-4">
            Keine Einsätze für diesen Filter gefunden.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredBookings.map((b) => {
              const hours = calcHours(b.start_time, b.end_time);
              const { rating, comment, hasExisting, hasPending } = getPendingOrReview(b.id);
              const isParent = role === "parent";
              const wasCancelled = role === "sitter" && cancelledBookingIds.has(b.id);
              const missingConfirmations: string[] = [];
              if (!b.parent_confirmed_at) missingConfirmations.push("Die Familie muss noch die Zeiten bestätigen.");
              if (!b.sitter_confirmed_at) missingConfirmations.push("Die Fachkraft muss noch die Zeiten bestätigen.");
              if (!b.parent_completion_confirmed_at) missingConfirmations.push("Die Familie muss den Abschluss noch bestätigen.");
              const reviewLocked = isParent && !hasExisting && missingConfirmations.length > 0;

              return (
                <BookingCard
                  key={b.id}
                  viewerRole={isParent ? "parent" : "sitter"}
                  density="default"
                  onClick={() => navigate(`/buchungen/${b.id}`)}
                  booking={{
                    id: b.id,
                    status: "completed",
                    counterpartName: b.counterpart_name,
                    dayOfWeek: b.day_of_week,
                    startTime: b.start_time,
                    endTime: b.end_time,
                    childName: b.child_name,
                    totalPrice: b.total_price,
                  }}
                >
                  <div className="space-y-3">
                    {wasCancelled && (
                      <div
                        className="inline-flex items-center gap-1 rounded-md border border-warning/40 bg-warning-muted px-2 py-1 text-xs text-warning-foreground"
                        title="Die Eltern haben den Eintrag storniert. Diese Stunden sind wieder offen."
                      >
                        <Undo2 className="w-3 h-3" />
                        Wieder offen — Storno durch Eltern
                      </div>
                    )}

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>{hours.toFixed(1)} h</span>
                      {b.counterpart_city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {b.counterpart_city}
                        </span>
                      )}
                      {b.child_name && !isParent && (
                        <span className="inline-flex items-center gap-1">
                          <Baby className="w-3 h-3" />
                          {b.child_name}
                        </span>
                      )}
                      {b.hourly_rate_at_booking != null && (
                        <span>{b.hourly_rate_at_booking.toFixed(2)} €/h</span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-border space-y-2">
                      {reviewLocked ? (
                        <div className="space-y-2">
                          {missingConfirmations.map((line) => (
                            <p key={line} className="text-xs text-muted-foreground">{line}</p>
                          ))}
                          {!b.parent_completion_confirmed_at && (
                            <Button
                              size="sm"
                              onClick={async (event) => {
                                event.stopPropagation();
                                const { error } = await supabase
                                  .from("bookings")
                                  .update({ parent_completion_confirmed_at: new Date().toISOString() })
                                  .eq("id", b.id);
                                if (error) toast.error(bookingWriteError(error));
                                else fetchCompleted();
                              }}
                            >
                              Abschluss bestätigen
                            </Button>
                          )}
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm text-muted-foreground">Bewertung:</span>
                            <StarRating
                              value={rating}
                              readonly={!isParent}
                              size="sm"
                              onChange={(r) => {
                                setPendingRatings((prev) => {
                                  const n = new Map(prev);
                                  n.set(b.id, {
                                    rating: r,
                                    comment: prev.get(b.id)?.comment ?? reviews.get(b.id)?.comment ?? "",
                                  });
                                  return n;
                                });
                              }}
                            />
                            {!isParent && hasExisting && (
                              <span className="text-xs text-muted-foreground">({rating}/5)</span>
                            )}
                            {!isParent && !hasExisting && (
                              <span className="text-xs text-muted-foreground italic">Noch nicht bewertet</span>
                            )}
                          </div>
                          {isParent && (
                            <>
                              <Textarea
                                placeholder="Optionaler Kommentar…"
                                value={comment}
                                onChange={(e) => {
                                  setPendingRatings((prev) => {
                                    const n = new Map(prev);
                                    n.set(b.id, {
                                      rating: prev.get(b.id)?.rating ?? reviews.get(b.id)?.rating ?? 0,
                                      comment: e.target.value,
                                    });
                                    return n;
                                  });
                                }}
                                className="text-sm min-h-[60px]"
                              />
                              {hasPending && (
                                <Button
                                  size="sm"
                                  onClick={() => handleSaveReview(b)}
                                  disabled={savingReview === b.id || (pendingRatings.get(b.id)?.rating ?? 0) === 0}
                                >
                                  {savingReview === b.id && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                                  {hasExisting ? "Bewertung aktualisieren" : "Bewertung speichern"}
                                </Button>
                              )}
                            </>
                          )}
                          {!isParent && hasExisting && comment && (
                            <p className="text-sm text-muted-foreground italic">„{comment}"</p>
                          )}
                        </>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Erstellt am {new Date(b.created_at).toLocaleDateString("de-DE")}
                    </p>
                  </div>
                </BookingCard>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default CompletedBookingsList;
