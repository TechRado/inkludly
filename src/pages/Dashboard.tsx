import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Loader2,
  ChevronRight,
  Receipt,
  Sparkles,
  X,
  MessageCircle,
  Play,
  Square,
  Clock,
  Info,
} from "lucide-react";
import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";
import SitterDashboardView from "@/components/SitterDashboardView";
import AppShell from "@/components/AppShell";
import { motion } from "framer-motion";
import FeedbackDialog from "@/components/FeedbackDialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import LiveTimer from "@/components/LiveTimer";
import BudgetBoosterCard from "@/components/BudgetBoosterCard";
import { BudgetRulesPendingNotice } from "@/components/BudgetRulesPendingNotice";
import { isFeatureEnabled } from "@/lib/featureFlags";
import { FounderNote } from "@/components/FounderNote";
import BetaWelcomeModal from "@/components/BetaWelcomeModal";
import { DAYS_SHORT, toIsoWeekday } from "@/lib/dateUtils";
import { Mascot } from "@/components/Mascot";


interface UpcomingBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  created_at: string;
  status: string;
  sitter_name: string;
  parent_started_at: string | null;
  sitter_started_at: string | null;
}

interface ActiveBooking {
  id: string;
  sitter_name: string;
  actual_start: string;
  parent_ended_at: string | null;
  sitter_ended_at: string | null;
}

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [upcomingBookings, setUpcomingBookings] = useState<UpcomingBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [pioneerDismissed, setPioneerDismissed] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [activeBooking, setActiveBooking] = useState<ActiveBooking | null>(null);
  const [endingSession, setEndingSession] = useState(false);
  const [showLongSessionWarning, setShowLongSessionWarning] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (!profile) return;
    setPioneerDismissed(!!(profile as any).pioneer_card_dismissed_at);
  }, [profile]);

  useEffect(() => {
    if (!activeBooking || activeBooking.parent_ended_at) {
      setShowLongSessionWarning(false);
      return;
    }
    const checkDuration = () => {
      const elapsed = (Date.now() - new Date(activeBooking.actual_start).getTime()) / 3600000;
      setShowLongSessionWarning(elapsed > 6);
    };
    checkDuration();
    const id = setInterval(checkDuration, 60000);
    return () => clearInterval(id);
  }, [activeBooking]);

  useEffect(() => {
    if (!showLongSessionWarning || !user || !activeBooking) return;
    const createReminder = async () => {
      const { data: existing } = await supabase
        .from("notifications")
        .select("id")
        .eq("user_id", user.id)
        .like("title", "Einsatz-Erinnerung%")
        .like("link", `%${activeBooking.id}%`)
        .limit(1);
      if (existing && existing.length > 0) return;
      await supabase.from("notifications").insert({
        user_id: user.id,
        title: "Einsatz-Erinnerung ⏰",
        body: `Dein Einsatz mit ${activeBooking.sitter_name} läuft seit über 6 Stunden — vergiss nicht, ihn zu beenden!`,
        link: `/dashboard#booking-${activeBooking.id}`,
      });
    };
    createReminder();
  }, [showLongSessionWarning, user, activeBooking]);

  useEffect(() => {
    if (authLoading || !user || !roles.includes("eltern")) return;
    fetchUpcoming();
  }, [authLoading, user, roles]);

  const fetchUpcoming = async () => {
    if (!user) return;
    setLoading(true);

    const { data: bk } = await supabase
      .from("bookings")
      .select(
        `
        id, day_of_week, start_time, end_time, created_at, status, parent_started_at, sitter_started_at, actual_start, parent_ended_at, sitter_ended_at,
        sitter_profiles!bookings_sitter_profile_id_fkey (
          profiles!sitter_profiles_profile_id_fkey ( full_name )
        )
      `,
      )
      .eq("parent_id", user.id)
      .in("status", ["pending", "confirmed", "active"])
      .order("created_at", { ascending: false })
      .limit(10);

    if (bk) {
      const getName = (b: any) => b.sitter_profiles?.profiles?.full_name ?? "Fachkraft";

      setUpcomingBookings(
        bk
          .filter((b: any) => b.status !== "active")
          .map((b: any) => ({
            id: b.id,
            day_of_week: b.day_of_week,
            start_time: b.start_time,
            end_time: b.end_time,
            created_at: b.created_at,
            status: b.status,
            sitter_name: getName(b),
            parent_started_at: b.parent_started_at,
            sitter_started_at: b.sitter_started_at,
          })),
      );

      const active = bk.find((b: any) => b.status === "active");
      if (active && active.actual_start) {
        setActiveBooking({
          id: active.id,
          sitter_name: getName(active),
          actual_start: active.actual_start,
          parent_ended_at: active.parent_ended_at,
          sitter_ended_at: active.sitter_ended_at,
        });
      } else {
        setActiveBooking(null);
      }
    }
    setLoading(false);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-sky-50">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500" />
      </div>
    );
  }

  const handleParentStart = async (bookingId: string) => {
    if (!user) return;
    setStartingId(bookingId);
    const booking = upcomingBookings.find((b) => b.id === bookingId);
    const sitterAlreadyStarted = !!booking?.sitter_started_at;

    const updateData: any = { parent_started_at: new Date().toISOString() };
    if (sitterAlreadyStarted) {
      updateData.status = "active";
      updateData.actual_start = new Date().toISOString();
    }

    const { error } = await supabase.from("bookings").update(updateData).eq("id", bookingId).eq("parent_id", user.id);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      if (sitterAlreadyStarted) {
        toast.success("Einsatz gestartet! ⏱️ Beide Seiten haben bestätigt.");
      } else {
        toast.success("Start bestätigt ✓ — Warte auf Bestätigung der Fachkraft.");
      }
      fetchUpcoming();
    }
    setStartingId(null);
  };

  const handleParentEnd = async (bookingId: string) => {
    if (!user) return;
    setEndingSession(true);
    const { data: freshBooking } = await supabase
      .from("bookings")
      .select("sitter_ended_at")
      .eq("id", bookingId)
      .eq("parent_id", user.id)
      .single();

    const sitterAlreadyEnded = !!(freshBooking as any)?.sitter_ended_at;
    const updateData: any = { parent_ended_at: new Date().toISOString() };
    if (sitterAlreadyEnded) {
      updateData.status = "completed";
      updateData.actual_end = new Date().toISOString();
    }

    const { error } = await supabase.from("bookings").update(updateData).eq("id", bookingId).eq("parent_id", user.id);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      if (sitterAlreadyEnded) {
        toast.success("Einsatz abgeschlossen! ✅ Bereit zur Abrechnung.");
      } else {
        toast.success("Ende bestätigt ✓ — Warte auf Bestätigung der Fachkraft.");
      }
      fetchUpcoming();
    }
    setEndingSession(false);
  };

  if (roles.includes("fachkraft")) {
    return <SitterDashboardView fullName={profile?.full_name || ""} />;
  }

  return (
    <AppShell bgClassName="bg-[#FBF9F3]">
      <div className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-20 w-64 h-56 rounded-full bg-[#A7D8C4] opacity-40 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-40 -left-16 w-48 h-48 rounded-full bg-[#F6C99B] opacity-30 blur-2xl"
        />
        <div className="relative px-4 pt-6 pb-8 space-y-5 max-w-2xl mx-auto">
        {/* Greeting */}
        <div className="flex items-center gap-3">
          <Mascot pose="neutral" size={48} />
          <div>
            <h1 className="text-xl font-bold text-slate-800 tracking-tight">
              Hallo{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}! 🌈
            </h1>
            <p className="text-sm text-muted-foreground font-medium mt-0.5">Schön, dass du da bist.</p>
          </div>
        </div>

        {/* § 42a SGB XI Info-Badge */}
        <HoverCard openDelay={100} closeDelay={150}>
          <HoverCardTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 border border-sky-200 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100 transition"
            >
              <Info className="w-3 h-3" />
              Neu ab 01.07.2025: § 42a SGB XI
            </button>
          </HoverCardTrigger>
          <HoverCardContent align="start" className="w-80 rounded-2xl border-border shadow-xl">
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-foreground">Verhinderungs- und Kurzzeitpflege zusammengeführt</h4>
              {isFeatureEnabled("calculatorRules2027Approved") ? (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Seit 01.07.2025 gibt es einen gemeinsamen Jahresbetrag von{" "}
                  <span className="font-bold text-sky-700">3.539 €</span> (§ 42a SGB XI). Du kannst frei wählen, wie du
                  diesen Topf für Sitter, Ersatzpflege oder Kurzzeitpflege einsetzt — kein Transfer mehr nötig.
                </p>
              ) : (
                <BudgetRulesPendingNotice />
              )}
              <p className="text-xs text-muted-foreground italic pt-1 border-t border-border">
                Unverbindliche Information. inkludly bietet keine Rechtsberatung.
              </p>
            </div>
          </HoverCardContent>
        </HoverCard>

        {/* Budget Booster */}
        <BudgetBoosterCard profile={profile as any} />

        {/* Active Session Timer */}
        {activeBooking && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-6 bg-gradient-to-br from-emerald-500 to-emerald-400 rounded-pill text-white shadow-lg relative overflow-hidden"
          >
            <div className="absolute -top-16 -right-16 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2 text-white/70 text-xs font-bold uppercase tracking-widest">
                <Clock className="w-3.5 h-3.5 animate-pulse" /> Einsatz läuft
              </div>
              <h2 className="text-lg font-bold">{activeBooking.sitter_name}</h2>
              <LiveTimer startTime={activeBooking.actual_start} className="text-white mt-2" />

              {showLongSessionWarning && !activeBooking.parent_ended_at && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-3 px-3 py-2 bg-amber-400/30 backdrop-blur-sm rounded-2xl border border-amber-300/40"
                >
                  <p className="text-white text-xs font-bold">
                    ⏰ Dieser Einsatz läuft seit über 6 Stunden. Vergiss nicht, ihn zu beenden!
                  </p>
                </motion.div>
              )}

              {activeBooking.sitter_ended_at && !activeBooking.parent_ended_at && (
                <p className="text-white/80 text-xs font-bold mt-2">✅ Fachkraft hat beendet — jetzt du!</p>
              )}
              {activeBooking.parent_ended_at && !activeBooking.sitter_ended_at && (
                <p className="text-white/80 text-xs font-bold mt-2">⏳ Warte auf Bestätigung der Fachkraft…</p>
              )}

              {!activeBooking.parent_ended_at && (
                <Button
                  size="sm"
                  onClick={() => handleParentEnd(activeBooking.id)}
                  disabled={endingSession}
                  className="mt-4 rounded-2xl font-bold bg-white/20 hover:bg-white/30 text-white border-0 backdrop-blur-sm"
                >
                  <Square className="w-3.5 h-3.5 mr-1" /> Einsatz beenden
                </Button>
              )}
            </div>
          </motion.div>
        )}

        {/* Founder-Note (Eltern) */}
        {!pioneerDismissed && (
          <div className="relative">
            <FounderNote
              footer={
                <button
                  onClick={() => setShowFeedback(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 transition-colors"
                >
                  ✉️ Feedback direkt an mich
                </button>
              }
            />
            <button
              onClick={async () => {
                setPioneerDismissed(true);
                if (user) {
                  await supabase
                    .from("profiles")
                    .update({
                      pioneer_card_dismissed_at: new Date().toISOString(),
                    } as any)
                    .eq("user_id", user.id);
                }
              }}
              aria-label="Hinweis schließen"
              className="absolute top-5 right-4 w-7 h-7 rounded-full bg-white/80 hover:bg-rose-50 flex items-center justify-center transition-colors z-10"
            >
              <X className="w-3.5 h-3.5 text-slate-500" />
            </button>
          </div>
        )}

        {/* Upcoming Bookings */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-3"
        >
          <p className="text-xs font-bold uppercase text-slate-500 tracking-wide">Nächste Termine</p>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
            </div>
          ) : upcomingBookings.length === 0 ? (
            <div className="p-6 bg-slate-50 rounded-pill border-[3px] border-slate-100 text-center">
              <Mascot pose="encouraging" size={56} className="mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-500">Keine anstehenden Termine</p>
              <p className="text-xs text-slate-600 mt-1">Finde eine passende Fachkraft über die Suche.</p>
            </div>
          ) : (
            upcomingBookings.map((b) => {
              const todayDow = toIsoWeekday(new Date().getDay());
              const isBookingToday = b.status === "confirmed" && b.day_of_week === todayDow;
              const parentStarted = !!b.parent_started_at;
              const sitterStarted = !!b.sitter_started_at;

              return (
                <div key={b.id} className="p-4 bg-slate-50 rounded-2xl border-[3px] border-slate-100">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-700">{b.sitter_name}</p>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            b.status === "confirmed" ? "text-emerald-600 bg-emerald-50" : "text-amber-600 bg-amber-50"
                          }`}
                        >
                          {b.status === "confirmed" ? "Bestätigt" : "Anfrage"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-bold mt-0.5">
                        {DAYS_SHORT[b.day_of_week]} · {b.start_time.slice(0, 5)}–{b.end_time.slice(0, 5)}
                      </p>
                    </div>
                  </div>

                  {isBookingToday && (
                    <div className="mt-2 space-y-1.5">
                      {sitterStarted && !parentStarted && (
                        <p className="text-xs text-emerald-600 font-medium">✅ Fachkraft hat gestartet — jetzt du!</p>
                      )}
                      {parentStarted && !sitterStarted && (
                        <p className="text-xs text-amber-600 font-medium">⏳ Warte auf Bestätigung der Fachkraft…</p>
                      )}
                      {!parentStarted && (
                        <Button
                          size="sm"
                          onClick={() => handleParentStart(b.id)}
                          disabled={startingId === b.id}
                          className="text-xs bg-sky-500 hover:bg-sky-600 text-white rounded-2xl font-bold mt-1"
                        >
                          <Play className="w-3 h-3 mr-1" /> Einsatz starten
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </motion.div>

        {/* CTA to billing */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          onClick={() => navigate("/abrechnung")}
          className="w-full flex items-center justify-between p-5 bg-emerald-600 text-white rounded-pill font-bold text-sm hover:bg-emerald-700 transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5" />
            <span>Abrechnungs-Center öffnen</span>
          </div>
          <ChevronRight className="w-5 h-5" />
        </motion.button>

        {/* Feedback CTA */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25 }}
          onClick={() => setShowFeedback(true)}
          className="w-full flex items-center justify-between p-4 bg-white border-2 border-slate-100 rounded-pill font-bold text-sm text-slate-600 hover:bg-slate-50 transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <MessageCircle className="w-5 h-5 text-emerald-500" />
            <span>✉️ Feedback direkt an mich</span>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-600" />
        </motion.button>

        <FeedbackDialog open={showFeedback} onOpenChange={setShowFeedback} />
        </div>
      </div>
      <BetaWelcomeModal userId={user?.id} />
    </AppShell>
  );
};

export default Dashboard;
