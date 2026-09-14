import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Loader2, Calendar, Clock, User as UserIcon, MessageSquare, AlertCircle, ArrowLeft, CheckCircle2, XCircle, PenLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { ScreenContainer, PageHeader, SectionCard, StatusBadge } from "@/components/layout";
import { Button } from "@/components/ui/button";
import BookingStatusTimeline from "@/components/booking/BookingStatusTimeline";
import { formatBookingTimeRange, getStatusMeta, type BookingStatus } from "@/lib/bookingStatus";
import { respondToBooking, confirmBookingTimes } from "@/lib/bookingActions";
import { toast } from "sonner";
import { DAYS_SHORT } from "@/lib/dateUtils";
import { formatTimeRange } from "@/lib/timeRange";

// ISO order (Monday = 0), matching bookings.day_of_week.
const DAYS = DAYS_SHORT;

interface BookingDetail {
  id: string;
  parent_id: string;
  sitter_profile_id: string;
  status: BookingStatus;
  day_of_week: number | null;
  start_time: string | null;
  end_time: string | null;
  ends_next_day?: boolean | null;
  message: string | null;
  response_note: string | null;
  created_at: string;
  updated_at: string;
  actual_start: string | null;
  actual_end: string | null;
  parent_started_at: string | null;
  sitter_started_at: string | null;
  parent_ended_at: string | null;
  sitter_ended_at: string | null;
  parent_confirmed_at: string | null;
  sitter_confirmed_at: string | null;
  hourly_rate_at_booking: number | null;
  total_price: number | null;
  billing_type: string | null;
}

const fmt = (t?: string | null) => (t ? t.slice(0, 5) : "");

const BookingDetailPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [counterpartName, setCounterpartName] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [acting, setActing] = useState<"accept" | "reject" | "confirm" | null>(null);

  useEffect(() => {
    if (!id || !user) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (cancelled) return;
      if (error || !data) {
        setBooking(null);
        setLoading(false);
        return;
      }

      const isParent = data.parent_id === user.id;

      // counterpart
      if (isParent) {
        const { data: sp } = await supabase
          .from("sitter_profiles")
          .select("profiles!sitter_profiles_profile_id_fkey(full_name, user_id)")
          .eq("id", data.sitter_profile_id)
          .maybeSingle();
        const profile = sp?.profiles as unknown as { full_name: string; user_id: string } | null;
        setCounterpartName(profile?.full_name ?? "Fachkraft");
      } else {
        const { data: parent } = await supabase
          .from("profiles")
          .select("full_name, user_id")
          .eq("user_id", data.parent_id)
          .maybeSingle();
        const sitterCheck = await supabase
          .from("sitter_profiles")
          .select("id, profile_id, profiles!sitter_profiles_profile_id_fkey(user_id)")
          .eq("id", data.sitter_profile_id)
          .maybeSingle();
        const sitterUserId = (sitterCheck.data?.profiles as unknown as { user_id: string } | null)?.user_id;
        if (sitterUserId !== user.id) {
          setForbidden(true);
          setLoading(false);
          return;
        }
        setCounterpartName(parent?.full_name ?? "Familie");
      }

      setBooking(data as BookingDetail);
      setLoading(false);
    };

    load();

    // realtime
    const channel = supabase
      .channel(`booking-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "bookings", filter: `id=eq.${id}` },
        (payload) => {
          const next = payload.new as BookingDetail;
          setBooking((prev) => {
            if (prev && prev.status !== next.status) {
              toast.success(`Status aktualisiert: ${getStatusMeta(next.status).label}`);
            }
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [id, user]);

  if (authLoading || loading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/buchungen" title="Buchung">
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (forbidden) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/buchungen" title="Buchung">
        <ScreenContainer>
          <SectionCard>
            <div className="flex flex-col items-center text-center py-8 gap-3">
              <AlertCircle className="w-10 h-10 text-destructive" />
              <h2 className="font-semibold text-lg">Zugriff verweigert</h2>
              <p className="text-sm text-muted-foreground max-w-sm">
                Du hast keine Berechtigung, diese Buchung zu sehen.
              </p>
              <Button onClick={() => navigate("/dashboard")}>Zum Dashboard</Button>
            </div>
          </SectionCard>
        </ScreenContainer>
      </AppShell>
    );
  }

  if (!booking) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/buchungen" title="Buchung">
        <ScreenContainer>
          <SectionCard>
            <div className="flex flex-col items-center text-center py-8 gap-3">
              <AlertCircle className="w-10 h-10 text-muted-foreground" />
              <h2 className="font-semibold text-lg">Buchung nicht gefunden</h2>
              <p className="text-sm text-muted-foreground">
                Diese Buchung existiert nicht oder wurde gelöscht.
              </p>
              <Button onClick={() => navigate("/buchungen")}>Zurück zu Buchungen</Button>
            </div>
          </SectionCard>
        </ScreenContainer>
      </AppShell>
    );
  }

  const isParent = booking.parent_id === user?.id;
  const backTo = isParent ? "/buchungen" : "/dashboard";

  const timeLine =
    booking.actual_start
      ? formatBookingTimeRange(booking.actual_start, booking.actual_end)
      : booking.day_of_week != null && booking.start_time
        ? `${DAYS[booking.day_of_week]}, ${booking.end_time ? `${formatTimeRange(booking.start_time, booking.end_time, !!booking.ends_next_day)} Uhr` : `${fmt(booking.start_time)} Uhr`}`
        : "—";

  return (
    <AppShell bgClassName="bg-[#FBF9F3]" backTo={backTo} title="Buchung">
      <ScreenContainer>
        <PageHeader
          title={counterpartName}
          description={isParent ? "Übersicht & Status deiner Buchung" : "Übersicht & Status der Anfrage"}
          actions={<StatusBadge status={booking.status} />}
        />

        <div className="space-y-6">
          {/* Eckdaten */}
          <SectionCard>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InfoRow icon={<Calendar className="w-4 h-4" />} label="Termin" value={timeLine} />
              <InfoRow
                icon={<UserIcon className="w-4 h-4" />}
                label={isParent ? "Fachkraft" : "Familie"}
                value={counterpartName}
              />
              {booking.total_price != null && (
                <InfoRow
                  icon={<Clock className="w-4 h-4" />}
                  label="Gesamtpreis"
                  value={`${booking.total_price.toFixed(2)} €`}
                />
              )}
              {booking.billing_type && (
                <InfoRow
                  icon={<Clock className="w-4 h-4" />}
                  label="Abrechnungsart"
                  value={booking.billing_type === "verhinderungspflege" ? "Verhinderungspflege" : booking.billing_type}
                />
              )}
            </div>

            {(booking.message || booking.response_note) && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {booking.message && (
                  <div className="rounded-md bg-muted/50 p-3">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Nachricht der Eltern</p>
                    <p className="text-sm italic">"{booking.message}"</p>
                  </div>
                )}
                {booking.response_note && (
                  <div className="rounded-md bg-muted/50 p-3">
                    <p className="text-xs font-medium text-muted-foreground mb-1">Antwort der Fachkraft</p>
                    <p className="text-sm italic">"{booking.response_note}"</p>
                  </div>
                )}
              </div>
            )}
          </SectionCard>

          {/* Timeline */}
          <SectionCard title="Status-Verlauf">
            <BookingStatusTimeline
              booking={{
                status: booking.status,
                created_at: booking.created_at,
                accepted_at: booking.status !== "pending" && booking.status !== "rejected" && booking.status !== "cancelled"
                  ? booking.updated_at
                  : booking.status === "rejected" || booking.status === "cancelled"
                    ? booking.updated_at
                    : null,
                actual_start: booking.actual_start,
                actual_end: booking.actual_end,
                parent_confirmed_at: booking.parent_confirmed_at,
                sitter_confirmed_at: booking.sitter_confirmed_at,
                counterpart_name: counterpartName,
              }}
            />
          </SectionCard>

          {/* Aktionen – nutzen die zentrale Logik aus lib/bookingActions */}
          {(() => {
            const role: "parent" | "sitter" = isParent ? "parent" : "sitter";
            const myConfirmedAt = role === "parent" ? booking.parent_confirmed_at : booking.sitter_confirmed_at;
            const canRespond = !isParent && booking.status === "pending";
            const canSign =
              (booking.status === "completed" || booking.status === "active") && !myConfirmedAt;

            if (!canRespond && !canSign) return null;

            const refresh = async () => {
              const { data } = await supabase.from("bookings").select("*").eq("id", booking.id).maybeSingle();
              if (data) setBooking(data as BookingDetail);
            };

            const onAccept = async () => {
              setActing("accept");
              const r = await respondToBooking(booking.id, "confirmed");
              setActing(null);
              if (r.ok) {
                toast.success("Anfrage bestätigt ✨");
                refresh();
              } else toast.error((r as any).message);
            };

            const onReject = async () => {
              setActing("reject");
              const r = await respondToBooking(booking.id, "rejected");
              setActing(null);
              if (r.ok) {
                toast("Anfrage abgelehnt.");
                refresh();
              } else toast.error((r as any).message);
            };

            const onSign = async () => {
              setActing("confirm");
              const r = await confirmBookingTimes(booking.id, role);
              setActing(null);
              if (r.ok) {
                toast.success(r.alreadyDone ? "Bereits gegengezeichnet." : "Zeiten gegengezeichnet ✅");
                refresh();
              } else toast.error((r as any).message);
            };

            return (
              <SectionCard title="Aktionen">
                <div className="flex flex-wrap gap-2">
                  {canRespond && (
                    <>
                      <Button onClick={onAccept} disabled={!!acting}>
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        {acting === "accept" ? "Wird bestätigt…" : "Anfrage bestätigen"}
                      </Button>
                      <Button variant="outline" onClick={onReject} disabled={!!acting}>
                        <XCircle className="w-4 h-4 mr-2" />
                        {acting === "reject" ? "Wird abgelehnt…" : "Ablehnen"}
                      </Button>
                    </>
                  )}
                  {canSign && (
                    <Button onClick={onSign} disabled={!!acting}>
                      <PenLine className="w-4 h-4 mr-2" />
                      {acting === "confirm" ? "Wird gespeichert…" : "Zeiten gegenzeichnen"}
                    </Button>
                  )}
                </div>
                {canSign && (
                  <p className="text-xs text-muted-foreground mt-3">
                    Mit dem Gegenzeichnen bestätigst du die geleisteten Zeiten rechtsverbindlich für die Abrechnung.
                  </p>
                )}
              </SectionCard>
            );
          })()}

          {/* Quick actions */}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate("/nachrichten")}>
              <MessageSquare className="w-4 h-4 mr-2" />
              Nachricht senden
            </Button>
            <Button variant="ghost" onClick={() => navigate(backTo)}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Zurück zur Übersicht
            </Button>
          </div>
        </div>
      </ScreenContainer>
    </AppShell>
  );
};

const InfoRow = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="flex items-start gap-3">
    <div className="mt-0.5 text-muted-foreground">{icon}</div>
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-foreground truncate">{value}</p>
    </div>
  </div>
);

export default BookingDetailPage;
