import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarCheck,
  Clock,
  Euro,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
  User as UserIcon,
  Loader2,
  MessageSquare,
  X,
  Calendar,
  Receipt,
  ChevronRight,
  Play,
  Inbox,
  Square,
  Eye,
  TrendingUp,
} from "lucide-react";
import LiveTimer from "@/components/LiveTimer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import AppShell from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import FeedbackDialog from "@/components/FeedbackDialog";
import { DAYS_SHORT as DAYS, toIsoWeekday } from "@/lib/dateUtils";


interface PendingBooking {
  id: string;
  parent_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  message: string | null;
  created_at: string;
  parent_name: string;
}

interface ConfirmedBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  parent_name: string;
  sitter_earnings: number | null;
  parent_started_at: string | null;
  sitter_started_at: string | null;
}

interface ActiveBooking {
  id: string;
  parent_name: string;
  actual_start: string;
  parent_ended_at: string | null;
  sitter_ended_at: string | null;
}

interface SitterDashboardViewProps {
  fullName: string;
}

const SitterDashboardView = ({ fullName }: SitterDashboardViewProps) => {
  const firstName = fullName?.split(" ")[0] || "dort";
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pioneerDismissed, setPioneerDismissed] = useState(
    () => localStorage.getItem("pioneer_card_sitter_dismissed") === "true",
  );

  const [pending, setPending] = useState<PendingBooking[]>([]);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseNote, setResponseNote] = useState("");
  const [updating, setUpdating] = useState(false);
  const [sitterProfileId, setSitterProfileId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  const [activeBooking, setActiveBooking] = useState<ActiveBooking | null>(null);
  const [showLongSessionWarning, setShowLongSessionWarning] = useState(false);
  const [viewStats, setViewStats] = useState<{ total: number; last_7_days: number; today: number; yesterday: number; last_view_at: string | null } | null>(null);

  useEffect(() => {
    if (user) fetchBookings();
  }, [user]);

  // Reminder: check if active booking > 6h and sitter hasn't ended
  useEffect(() => {
    if (!activeBooking || activeBooking.sitter_ended_at) {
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

  // Create notification for long sessions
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
        body: `Dein Einsatz mit ${activeBooking.parent_name} läuft seit über 6 Stunden — vergiss nicht, ihn zu beenden!`,
        link: `/dashboard#booking-${activeBooking.id}`,
      });
    };
    createReminder();
  }, [showLongSessionWarning, user, activeBooking]);

  const fetchBookings = async () => {
    if (!user) return;
    setLoading(true);

    const { data: spId } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
    if (!spId) {
      setLoading(false);
      return;
    }
    setSitterProfileId(spId);

    // Profil-Aufrufe laden
    supabase.rpc("get_profile_view_stats", { _sitter_profile_id: spId }).then(({ data }) => {
      if (data && data[0]) {
        setViewStats({
          total: Number(data[0].total ?? 0),
          last_7_days: Number(data[0].last_7_days ?? 0),
          today: Number(data[0].today ?? 0),
          yesterday: Number(data[0].yesterday ?? 0),
          last_view_at: data[0].last_view_at ?? null,
        });
      } else {
        setViewStats({ total: 0, last_7_days: 0, today: 0, yesterday: 0, last_view_at: null });
      }
    });

    const { data } = await supabase
      .from("bookings")
      .select("id, parent_id, day_of_week, start_time, end_time, message, created_at, status, sitter_earnings, parent_started_at, sitter_started_at, actual_start, parent_ended_at, sitter_ended_at")
      .eq("sitter_profile_id", spId)
      .in("status", ["pending", "confirmed", "active"])
      .order("created_at", { ascending: false });

    if (data) {
      const parentIds = [...new Set(data.map((b) => b.parent_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", parentIds.length > 0 ? parentIds : ["none"]);

      const getName = (pid: string) => profiles?.find((p) => p.user_id === pid)?.full_name ?? "Familie";

      setPending(data.filter((b) => b.status === "pending").map((b) => ({ ...b, parent_name: getName(b.parent_id) })));
      const confirmedBookings = data.filter((b) => b.status === "confirmed");
      setConfirmed(
        confirmedBookings.map((b) => ({
          id: b.id,
          day_of_week: b.day_of_week,
          start_time: b.start_time,
          end_time: b.end_time,
          parent_name: getName(b.parent_id),
          sitter_earnings: b.sitter_earnings,
          parent_started_at: b.parent_started_at,
          sitter_started_at: b.sitter_started_at,
        })),
      );

      // Active booking with timer
      const active = data.find((b) => b.status === "active");
      if (active && active.actual_start) {
        setActiveBooking({
          id: active.id,
          parent_name: getName(active.parent_id),
          actual_start: active.actual_start,
          parent_ended_at: active.parent_ended_at,
          sitter_ended_at: active.sitter_ended_at,
        });
      } else {
        setActiveBooking(null);
      }

      // Calculate monthly earnings from confirmed bookings
      const total = confirmedBookings.reduce((sum, b) => sum + (b.sitter_earnings ?? 0), 0);
      setMonthlyEarnings(total);
    }
    setLoading(false);
  };

  const fmt = (t: string) => t.slice(0, 5);

  const handleResponse = async (bookingId: string, parentId: string, status: "confirmed" | "rejected") => {
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ status, response_note: responseNote })
      .eq("id", bookingId);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(status === "confirmed" ? "Termin bestätigt! ✨" : "Anfrage abgelehnt.");

      try {
        const booking = pending.find((b) => b.id === bookingId);
        const emoji = status === "confirmed" ? "✅" : "❌";
        const statusText = status === "confirmed" ? "angenommen" : "abgelehnt";
        await supabase.from("notifications").insert({
          user_id: parentId,
          title: `Buchungsanfrage ${statusText}`,
          body: `${emoji} Deine Anfrage${booking ? ` für ${DAYS[booking.day_of_week]}, ${fmt(booking.start_time)}–${fmt(booking.end_time)} Uhr` : ""} wurde ${statusText}.${responseNote ? ` Nachricht: "${responseNote}"` : ""}`,
          link: "/buchungen",
        });
      } catch {
        /* non-critical */
      }

      if (user) {
        try {
          const { data: existing } = await supabase
            .from("conversations")
            .select("id")
            .eq("parent_id", parentId)
            .eq("sitter_user_id", user.id)
            .maybeSingle();

          let convId = existing?.id;
          if (!convId) {
            const { data: created } = await supabase
              .from("conversations")
              .insert({ parent_id: parentId, sitter_user_id: user.id })
              .select("id")
              .single();
            convId = created?.id;
          }

          if (convId) {
            const booking = pending.find((b) => b.id === bookingId);
            const emoji = status === "confirmed" ? "✅" : "❌";
            const msg =
              status === "confirmed"
                ? `${emoji} Terminanfrage angenommen! ${booking ? `${DAYS[booking.day_of_week]}, ${fmt(booking.start_time)}–${fmt(booking.end_time)}` : ""}${responseNote ? ` — "${responseNote}"` : ""}`
                : `${emoji} Terminanfrage leider abgelehnt.${responseNote ? ` — "${responseNote}"` : ""}`;
            await supabase.from("messages").insert({ conversation_id: convId, sender_id: user.id, content: msg });
          }
        } catch {
          /* non-critical */
        }
      }

      setRespondingId(null);
      setResponseNote("");
      fetchBookings();
    }
    setUpdating(false);
  };

  const nextConfirmed = confirmed[0];
  const todayDow = new Date().getDay();
  // Convert JS Sunday=0 to our Monday=0 format
  const todayIndex = todayDow === 0 ? 6 : todayDow - 1;
  const isToday = nextConfirmed && nextConfirmed.day_of_week === todayIndex;

  const handleStartSession = async (bookingId: string) => {
    if (!sitterProfileId) return;
    setUpdating(true);
    const booking = confirmed.find((b) => b.id === bookingId);
    // Re-fetch to get latest parent_started_at
    const { data: freshBooking } = await supabase
      .from("bookings")
      .select("parent_started_at")
      .eq("id", bookingId)
      .single();

    const parentAlreadyStarted = !!(freshBooking as any)?.parent_started_at;
    const updateData: any = { sitter_started_at: new Date().toISOString() };
    if (parentAlreadyStarted) {
      updateData.status = "active";
      updateData.actual_start = new Date().toISOString();
    }

    const { error } = await supabase
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      if (parentAlreadyStarted) {
        toast.success("Einsatz gestartet! ⏱️ Beide Seiten haben bestätigt.");
      } else {
        toast.success("Start bestätigt ✓ — Warte auf Bestätigung der Eltern.");
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleEndSession = async (bookingId: string) => {
    if (!sitterProfileId) return;
    setUpdating(true);
    const { data: freshBooking } = await supabase
      .from("bookings")
      .select("parent_ended_at")
      .eq("id", bookingId)
      .single();

    const parentAlreadyEnded = !!(freshBooking as any)?.parent_ended_at;
    const updateData: any = { sitter_ended_at: new Date().toISOString() };
    if (parentAlreadyEnded) {
      updateData.status = "completed";
      updateData.actual_end = new Date().toISOString();
    }

    const { error } = await supabase
      .from("bookings")
      .update(updateData)
      .eq("id", bookingId);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      if (parentAlreadyEnded) {
        toast.success("Einsatz abgeschlossen! ✅ Bereit zur Abrechnung.");
      } else {
        toast.success("Ende bestätigt ✓ — Warte auf Bestätigung der Eltern.");
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  return (
    <AppShell>
      <div className="px-4 pt-5 pb-8 max-w-lg mx-auto space-y-4">
        {/* ── HEADER: Fokus auf heute ── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
              {new Date().toLocaleDateString("de-DE", {
                weekday: "long", day: "numeric", month: "long"
              })}
            </p>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight leading-tight">
              {firstName}
            </h1>
          </div>
          <Link to="/sitter/profil">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center hover:scale-105 transition-transform">
              <UserIcon className="w-5 h-5 text-primary" strokeWidth={1.5} />
            </div>
          </Link>
        </motion.div>

        {/* ── PROFIL-AUFRUFE ── */}
        {viewStats && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl bg-card border border-border p-4 shadow-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Eye className="w-4 h-4 text-primary" strokeWidth={2} />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    Profil-Aufrufe
                  </p>
                  <p className="text-xs font-bold text-foreground">
                    Wer schaut sich dich an?
                  </p>
                </div>
              </div>
              {viewStats.today > viewStats.yesterday && viewStats.today > 0 && (
                <div className="flex items-center gap-1 text-success text-[10px] font-black bg-success-muted px-2 py-1 rounded-full">
                  <TrendingUp className="w-3 h-3" />
                  +{viewStats.today - viewStats.yesterday} vs. gestern
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-2.5 rounded-2xl bg-primary/5">
                <p className="text-xl font-black text-primary">{viewStats.today}</p>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mt-0.5">Heute</p>
              </div>
              <div className="text-center p-2.5 rounded-2xl bg-secondary/30">
                <p className="text-xl font-black text-foreground">{viewStats.last_7_days}</p>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mt-0.5">7 Tage</p>
              </div>
              <div className="text-center p-2.5 rounded-2xl bg-muted">
                <p className="text-xl font-black text-foreground">{viewStats.total}</p>
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide mt-0.5">Gesamt</p>
              </div>
            </div>
            {viewStats.last_view_at && (
              <p className="text-[10px] text-muted-foreground mt-2 text-center font-medium">
                Letzter Aufruf: {new Date(viewStats.last_view_at).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} Uhr
              </p>
            )}
            {viewStats.total === 0 && (
              <p className="text-[10px] text-muted-foreground mt-2 text-center italic">
                Noch keine Aufrufe — vervollständige dein Profil, um sichtbarer zu werden.
              </p>
            )}
          </motion.div>
        )}

        {/* ── AKTIVER EINSATZ (höchste Priorität) ── */}
        {activeBooking && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-[2.5rem] bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-white shadow-xl shadow-emerald-300/40 relative overflow-hidden"
          >
            <div className="absolute -top-12 -right-12 w-40 h-40 bg-white/10 rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <p className="text-[10px] font-black uppercase tracking-widest text-white/80">
                  Einsatz läuft gerade
                </p>
              </div>
              <p className="text-xl font-black">{activeBooking.parent_name}</p>
              <LiveTimer startTime={activeBooking.actual_start} className="text-white mt-1" />
              {showLongSessionWarning && !activeBooking.sitter_ended_at && (
                <div className="mt-3 p-2.5 bg-white/20 rounded-2xl">
                  <p className="text-xs font-bold text-white">
                    ⏰ Über 6 Stunden — vergiss nicht zu beenden!
                  </p>
                </div>
              )}
              <div className="mt-4 flex items-center gap-2">
                {activeBooking.parent_ended_at && !activeBooking.sitter_ended_at && (
                  <p className="text-xs font-bold text-white/80 flex-1">
                    ✅ Eltern haben beendet
                  </p>
                )}
                {activeBooking.sitter_ended_at && !activeBooking.parent_ended_at && (
                  <p className="text-xs font-bold text-white/80 flex-1">
                    ⏳ Warte auf Eltern…
                  </p>
                )}
                {!activeBooking.sitter_ended_at && (
                  <Button
                    size="sm"
                    onClick={() => handleEndSession(activeBooking.id)}
                    disabled={updating}
                    className="rounded-2xl font-black bg-white/20 hover:bg-white/30 text-white border-0 ml-auto"
                  >
                    <Square className="w-3.5 h-3.5 mr-1.5" />
                    Einsatz beenden
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* ── OFFENE ANFRAGEN (zweithöchste Priorität) ── */}
        {!loading && pending.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-2"
          >
            <div className="flex items-center gap-2 px-1">
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">
                {pending.length} offene Anfrage{pending.length > 1 ? "n" : ""}
              </p>
            </div>
            <AnimatePresence>
              {pending.map((b) => (
                <motion.div
                  key={b.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20, height: 0 }}
                  className="bg-white border-2 border-rose-100 rounded-[2rem] p-4"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4 text-rose-500" strokeWidth={1.5} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-black text-slate-800 text-sm">{b.parent_name}</p>
                      <p className="text-xs font-bold text-slate-500">
                        {DAYS[b.day_of_week]}, {fmt(b.start_time)} – {fmt(b.end_time)} Uhr
                      </p>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">
                      {new Date(b.created_at).toLocaleDateString("de-DE", {
                        day: "numeric", month: "short"
                      })}
                    </span>
                  </div>

                  {b.message && respondingId !== b.id && (
                    <div className="mb-3 px-3 py-2 bg-slate-50 rounded-xl text-xs text-slate-500 italic flex gap-2 items-start">
                      <MessageSquare className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                      „{b.message}"
                    </div>
                  )}

                  <AnimatePresence mode="wait">
                    {respondingId !== b.id ? (
                      <motion.div key="actions" className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleResponse(b.id, b.parent_id, "confirmed")}
                          disabled={updating}
                          className="rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs h-9"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Zusagen
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRespondingId(b.id)}
                          className="rounded-2xl font-black border-slate-200 text-xs h-9"
                        >
                          <XCircle className="w-3.5 h-3.5 mr-1" />
                          Ablehnen
                        </Button>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="reject-form"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-2"
                      >
                        <Textarea
                          placeholder="Grund (optional)…"
                          value={responseNote}
                          onChange={(e) => setResponseNote(e.target.value)}
                          className="rounded-xl border-slate-100 bg-slate-50 resize-none text-sm"
                          rows={2}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleResponse(b.id, b.parent_id, "rejected")}
                            disabled={updating}
                            variant="destructive"
                            className="rounded-2xl font-black text-xs h-9"
                          >
                            {updating && (
                              <Loader2 className="w-3 h-3 animate-spin mr-1" />
                            )}
                            Ablehnen
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setRespondingId(null);
                              setResponseNote("");
                            }}
                            className="rounded-2xl text-slate-400 text-xs h-9"
                          >
                            Abbrechen
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        {/* ── NÄCHSTER EINSATZ ── */}
        {!activeBooking && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {nextConfirmed ? (
              <div className="rounded-[2.5rem] bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-white shadow-lg relative overflow-hidden">
                <div className="absolute -top-10 -right-10 w-36 h-36 bg-white/5 rounded-full blur-2xl" />
                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-3">
                    <CalendarCheck className="w-3.5 h-3.5 text-white/60" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-white/60">
                      {isToday ? "Heute" : "Nächster Einsatz"}
                    </p>
                  </div>
                  <p className="text-xl font-black">{nextConfirmed.parent_name}</p>
                  <p className="text-white/70 text-sm font-bold mt-0.5">
                    {DAYS[nextConfirmed.day_of_week]}, {fmt(nextConfirmed.start_time)} – {fmt(nextConfirmed.end_time)} Uhr
                  </p>
                  {isToday && !nextConfirmed.sitter_started_at && (
                    <div className="mt-4 flex items-center gap-3">
                      <Button
                        size="sm"
                        onClick={() => handleStartSession(nextConfirmed.id)}
                        disabled={updating}
                        className="rounded-2xl font-black bg-emerald-500 hover:bg-emerald-400 text-white border-0"
                      >
                        <Play className="w-3.5 h-3.5 mr-1.5" />
                        Einsatz starten
                      </Button>
                      {nextConfirmed.parent_started_at && (
                        <p className="text-xs text-emerald-400 font-bold">
                          ✓ Eltern warten auf dich
                        </p>
                      )}
                    </div>
                  )}
                  {isToday && nextConfirmed.sitter_started_at && !nextConfirmed.parent_started_at && (
                    <div className="mt-3 flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                      <p className="text-xs text-white/70 font-bold">
                        Warte auf Eltern-Bestätigung…
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-[2.5rem] bg-slate-50 border-2 border-slate-100 p-6 text-center">
                <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-black text-slate-400">Kein Einsatz geplant</p>
                <p className="text-xs text-slate-300 mt-1">
                  Neue Anfragen erscheinen hier automatisch.
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* ── STATS: Verdienst mit Status ── */}
        <div className="grid grid-cols-2 gap-3">
          <Link to="/abrechnung" className="block">
            <div className="rounded-[2rem] bg-white border-2 border-slate-100 p-4 hover:border-emerald-200 hover:shadow-sm transition-all">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center mb-2">
                <Euro className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                Verdient
              </p>
              <p className="text-2xl font-black text-slate-800 mt-0.5">
                {monthlyEarnings.toFixed(0)} €
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Diesen Monat · Abrechnung →
              </p>
            </div>
          </Link>
          <Link to="/sitter/profil" className="block">
            <div className="rounded-[2rem] bg-white border-2 border-slate-100 p-4 hover:border-sky-200 hover:shadow-sm transition-all">
              <div className="w-9 h-9 rounded-xl bg-sky-50 flex items-center justify-center mb-2">
                <Calendar className="w-4 h-4 text-sky-600" />
              </div>
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                Verfügbarkeit
              </p>
              <p className="text-2xl font-black text-slate-800 mt-0.5">
                {confirmed.length}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Termine · Anpassen →
              </p>
            </div>
          </Link>
        </div>

        {/* ── WEITERE TERMINE ── */}
        {confirmed.length > 1 && (
          <div className="space-y-2">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest px-1">
              Weitere Termine
            </p>
            {confirmed.slice(1).map((b) => (
              <div
                key={b.id}
                className="flex items-center gap-3 p-3.5 bg-white border-2 border-slate-100 rounded-[2rem] hover:border-slate-200 transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-black text-slate-700">{b.parent_name}</p>
                  <p className="text-xs text-slate-400 font-medium">
                    {DAYS[b.day_of_week]}, {fmt(b.start_time)} – {fmt(b.end_time)}
                  </p>
                </div>
                {b.sitter_earnings != null && (
                  <span className="text-xs font-black text-emerald-600 shrink-0">
                    {b.sitter_earnings.toFixed(0)} €
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── PIONEER CARD (ganz unten, dismissbar) ── */}
        <AnimatePresence>
          {!pioneerDismissed && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="p-5 bg-gradient-to-br from-amber-50 to-rose-50 rounded-[2rem] border border-amber-100 relative"
            >
              <button
                onClick={() => {
                  localStorage.setItem("pioneer_card_sitter_dismissed", "true");
                  setPioneerDismissed(true);
                }}
                className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white/60 flex items-center justify-center hover:bg-white transition-colors"
              >
                <X className="w-3.5 h-3.5 text-slate-400" />
              </button>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-black text-slate-800">
                    Pionier-Fachkraft 🎉
                  </p>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Du gehörst zu den ersten Fachkräften auf inkludly.
                    Alles kostenlos, dein Feedback formt die Plattform.
                  </p>
                  <button
                    onClick={() => setShowFeedback(true)}
                    className="mt-2 text-xs font-black text-amber-700 underline"
                  >
                    Feedback geben →
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-slate-300" />
          </div>
        )}

        <FeedbackDialog open={showFeedback} onOpenChange={setShowFeedback} />
      </div>
    </AppShell>
  );
};

export default SitterDashboardView;
