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
} from "lucide-react";
import LiveTimer from "@/components/LiveTimer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import AppShell from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import FeedbackDialog from "@/components/FeedbackDialog";

const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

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
      <div className="px-4 pt-6 pb-8 max-w-lg mx-auto space-y-5">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-xl font-black text-foreground tracking-tight">
            Hallo {firstName}! 👋
          </h1>
          <p className="text-sm text-muted-foreground font-medium mt-0.5">Schön, dass du da bist.</p>
        </motion.div>

        {/* Active Session Timer */}
        {activeBooking && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-[2.5rem] bg-gradient-to-br from-emerald-500 to-emerald-400 p-6 text-white shadow-lg relative overflow-hidden"
          >
            <div className="absolute -top-16 -right-16 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-2 text-white/70 text-[10px] font-black uppercase tracking-widest">
                <Clock className="w-3.5 h-3.5 animate-pulse" /> Einsatz läuft
              </div>
              <h2 className="text-lg font-black">{activeBooking.parent_name}</h2>
              <LiveTimer startTime={activeBooking.actual_start} className="text-white mt-2" />

              {showLongSessionWarning && !activeBooking.sitter_ended_at && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="mt-3 px-3 py-2 bg-amber-400/30 backdrop-blur-sm rounded-2xl border border-amber-300/40 animate-pulse"
                >
                  <p className="text-white text-xs font-bold">⏰ Dieser Einsatz läuft seit über 6 Stunden. Vergiss nicht, ihn zu beenden!</p>
                </motion.div>
              )}

              {activeBooking.parent_ended_at && !activeBooking.sitter_ended_at && (
                <p className="text-white/80 text-xs font-bold mt-2">✅ Eltern haben beendet — jetzt du!</p>
              )}
              {activeBooking.sitter_ended_at && !activeBooking.parent_ended_at && (
                <p className="text-white/80 text-xs font-bold mt-2">⏳ Warte auf Bestätigung der Eltern…</p>
              )}

              {!activeBooking.sitter_ended_at && (
                <Button
                  size="sm"
                  onClick={() => handleEndSession(activeBooking.id)}
                  disabled={updating}
                  className="mt-4 rounded-2xl font-black bg-white/20 hover:bg-white/30 text-white border-0 backdrop-blur-sm"
                >
                  <Square className="w-3.5 h-3.5 mr-1" /> Einsatz beenden
                </Button>
              )}
            </div>
          </motion.div>
        )}

        {/* Pioneer Card — Glassmorphism */}
        <AnimatePresence>
          {!pioneerDismissed && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.35 }}
              className="p-5 bg-gradient-to-br from-amber-50/50 to-rose-50/50 backdrop-blur-sm rounded-[2rem] border border-amber-100/80 shadow-sm relative"
            >
              <button
                onClick={() => {
                  localStorage.setItem("pioneer_card_sitter_dismissed", "true");
                  setPioneerDismissed(true);
                }}
                className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white/60 flex items-center justify-center hover:bg-white transition-colors"
              >
                <X className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-amber-600" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-black text-foreground">Inkludly Pionier 🎉</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Du bist Teil der ersten Fachkräfte auf inkludly – danke! Dein Feedback formt die Plattform. Als Pionier nutzt du alles kostenlos.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowFeedback(true)}
                    className="mt-1 rounded-2xl text-xs font-bold border-amber-200 text-amber-700 hover:bg-amber-50"
                  >
                    ✉️ Feedback geben
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Next Job — Full Width Gradient Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05 }}
        >
          {nextConfirmed ? (
            <div className="rounded-[2.5rem] bg-gradient-to-br from-rose-500 to-rose-400 p-6 text-white shadow-lg relative overflow-hidden">
              <div className="absolute -top-16 -right-16 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-2 text-white/70 text-[10px] font-black uppercase tracking-widest">
                  <CalendarCheck className="w-3.5 h-3.5" /> Nächster Einsatz
                </div>
                <h2 className="text-xl font-black">{nextConfirmed.parent_name}</h2>
                <p className="text-white/80 text-sm font-bold mt-0.5">
                  {DAYS[nextConfirmed.day_of_week]}, {fmt(nextConfirmed.start_time)} – {fmt(nextConfirmed.end_time)} Uhr
                </p>
                {isToday && !(nextConfirmed as any).sitter_started_at && (
                  <Button
                    size="sm"
                    onClick={() => handleStartSession(nextConfirmed.id)}
                    disabled={updating}
                    className="mt-4 rounded-2xl font-black bg-white/20 hover:bg-white/30 text-white border-0 backdrop-blur-sm"
                  >
                    <Play className="w-3.5 h-3.5 mr-1" /> Einsatz starten
                  </Button>
                )}
                {isToday && (nextConfirmed as any).sitter_started_at && !(nextConfirmed as any).parent_started_at && (
                  <p className="mt-3 text-white/80 text-xs font-bold">⏳ Warte auf Bestätigung der Eltern…</p>
                )}
                {isToday && (nextConfirmed as any).parent_started_at && !(nextConfirmed as any).sitter_started_at && (
                  <p className="mt-3 text-white text-xs font-bold">✅ Eltern haben gestartet — jetzt du!</p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-[2.5rem] bg-slate-50 border border-slate-100 p-6 text-center shadow-sm">
              <CalendarCheck className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-400">Kein anstehender Einsatz</p>
              <p className="text-xs text-slate-300 mt-0.5">Warte auf Buchungsanfragen von Familien.</p>
            </div>
          )}
        </motion.div>

        {/* Stats Grid — 2 columns */}
        <div className="grid grid-cols-2 gap-3">
          {/* Finance Tile */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-[2rem] bg-card border border-slate-100 shadow-sm p-5"
          >
            <div className="w-9 h-9 rounded-2xl bg-rose-50 flex items-center justify-center mb-3">
              <Euro className="w-4.5 h-4.5 text-rose-500" />
            </div>
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wide">Verdient</p>
            <p className="text-2xl font-black text-foreground mt-0.5">
              {monthlyEarnings.toFixed(0)} €
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Diesen Monat</p>
          </motion.div>

          {/* Open Requests Tile */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="rounded-[2rem] bg-card border border-slate-100 shadow-sm p-5"
          >
            <div className="w-9 h-9 rounded-2xl bg-blue-50 flex items-center justify-center mb-3">
              <Inbox className="w-4.5 h-4.5 text-blue-500" />
            </div>
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wide">Anfragen</p>
            <div className="flex items-end gap-2 mt-0.5">
              <p className="text-2xl font-black text-foreground">{pending.length}</p>
              {pending.length > 0 && (
                <span className="mb-1 bg-destructive text-destructive-foreground text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                  !
                </span>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground mt-0.5">Offen</p>
          </motion.div>
        </div>

        {/* Open Requests Detail List */}
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : pending.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="rounded-[2rem] bg-card border border-slate-100 shadow-sm p-5"
          >
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wide mb-4">
              Offene Anfragen
            </p>
            <div className="space-y-3">
              <AnimatePresence>
                {pending.map((b) => (
                  <motion.div
                    key={b.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20, height: 0, marginBottom: 0 }}
                    transition={{ duration: 0.25 }}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-100"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-sm border border-slate-100">
                        <UserIcon className="w-4 h-4 text-muted-foreground" strokeWidth={1.5} />
                      </div>
                      <div className="flex-1">
                        <p className="font-black text-foreground text-sm">{b.parent_name}</p>
                        <span className="flex items-center gap-1 text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-lg w-fit mt-1">
                          <Clock className="w-3 h-3" />
                          {DAYS[b.day_of_week]}, {fmt(b.start_time)} – {fmt(b.end_time)}
                        </span>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {new Date(b.created_at).toLocaleDateString("de-DE")}
                        </p>
                      </div>
                    </div>

                    {b.message && respondingId !== b.id && (
                      <div className="mt-3 p-3 bg-white rounded-xl border border-slate-100 flex gap-2 text-xs text-muted-foreground italic">
                        <MessageSquare className="w-3.5 h-3.5 text-muted-foreground/50 mt-0.5 shrink-0" />"{b.message}"
                      </div>
                    )}

                    <AnimatePresence mode="wait">
                      {respondingId !== b.id ? (
                        <motion.div key="actions" className="flex gap-2 mt-3">
                          <Button
                            size="sm"
                            onClick={() => handleResponse(b.id, b.parent_id, "confirmed")}
                            disabled={updating}
                            className="rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-black flex-1 text-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Zusagen
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRespondingId(b.id)}
                            className="rounded-2xl font-black flex-1 border-slate-200 text-xs"
                          >
                            <XCircle className="w-3.5 h-3.5 mr-1" /> Ablehnen
                          </Button>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="reject-form"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-3 space-y-3 pt-3 border-t border-slate-100"
                        >
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                              Grund / Nachricht (optional)
                            </label>
                            <Textarea
                              placeholder="z.B. Ich bin an dem Tag leider nicht verfügbar..."
                              value={responseNote}
                              onChange={(e) => setResponseNote(e.target.value)}
                              className="rounded-xl border-slate-100 bg-white resize-none text-sm"
                              rows={2}
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              onClick={() => handleResponse(b.id, b.parent_id, "rejected")}
                              disabled={updating}
                              variant="destructive"
                              className="rounded-2xl font-black flex-1 text-xs"
                            >
                              {updating && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                              Ablehnen
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => { setRespondingId(null); setResponseNote(""); }}
                              className="rounded-2xl text-muted-foreground text-xs"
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
            </div>
          </motion.div>
        )}

        {/* Confirmed Bookings (Management) */}
        {confirmed.length > 1 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            className="rounded-[2rem] bg-card border border-slate-100 shadow-sm p-5"
          >
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-wide mb-3">
              Bestätigte Termine
            </p>
            <div className="space-y-2">
              {confirmed.slice(1).map((b) => (
                <div key={b.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-foreground">{b.parent_name}</p>
                    <p className="text-xs text-muted-foreground font-medium">
                      {DAYS[b.day_of_week]}, {fmt(b.start_time)} – {fmt(b.end_time)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Quick-Links */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 gap-3"
        >
          <Link to="/sitter/profil" className="block">
            <div className="rounded-[2rem] bg-card border border-slate-100 shadow-sm p-4 hover:bg-slate-50 transition-colors text-center">
              <div className="w-9 h-9 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-2">
                <Calendar className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-xs font-black text-foreground">Verfügbarkeit</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">anpassen</p>
            </div>
          </Link>
          <Link to="/abrechnung" className="block">
            <div className="rounded-[2rem] bg-card border border-slate-100 shadow-sm p-4 hover:bg-slate-50 transition-colors text-center">
              <div className="w-9 h-9 rounded-2xl bg-violet-50 flex items-center justify-center mx-auto mb-2">
                <Receipt className="w-4 h-4 text-violet-500" />
              </div>
              <p className="text-xs font-black text-foreground">Abrechnung</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Assistent</p>
            </div>
          </Link>
        </motion.div>

        {/* Profile Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <Link to="/sitter/profil" className="block">
            <div className="rounded-[2.5rem] bg-card border border-slate-100 shadow-sm p-5 flex items-center gap-4 hover:bg-slate-50 transition-all hover:scale-[1.01] active:scale-[0.99]">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                <UserIcon className="w-6 h-6 text-primary" strokeWidth={1.5} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-black text-foreground">{fullName || "Mein Profil"}</p>
                <p className="text-xs text-muted-foreground">Profil bearbeiten</p>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300" />
            </div>
          </Link>
        </motion.div>

        {/* Feedback CTA */}
        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.28 }}
          onClick={() => setShowFeedback(true)}
          className="w-full flex items-center justify-between p-5 bg-card border border-slate-100 rounded-[2.5rem] font-black text-sm text-foreground hover:bg-slate-50 transition-all hover:scale-[1.01] active:scale-[0.99] shadow-sm"
        >
          <div className="flex items-center gap-3">
            <MessageSquare className="w-5 h-5 text-primary" />
            <span>✉️ Feedback geben</span>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-300" />
        </motion.button>

        <FeedbackDialog open={showFeedback} onOpenChange={setShowFeedback} />
      </div>
    </AppShell>
  );
};

export default SitterDashboardView;
