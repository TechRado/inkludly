import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarCheck,
  Euro,
  CheckCircle2,
  XCircle,
  User as UserIcon,
  Loader2,
  MessageSquare,
  Calendar,
  ChevronRight,
  Play,
  Square,
  Eye,
  TrendingUp,
} from "lucide-react";
import LiveTimer from "@/components/LiveTimer";
import { FounderNote } from "@/components/FounderNote";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import AppShell from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import FeedbackDialog from "@/components/FeedbackDialog";
import { DAYS_SHORT as DAYS, toIsoWeekday } from "@/lib/dateUtils";
import { Mascot } from "@/components/Mascot";
import { SITTER_STEP_SUBMIT_DOCUMENTS } from "@/lib/verificationCopy";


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
  parent_id: string;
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

interface FormState {
  respondingId?: string;
  responseNote?: string;
}

interface SitterDashboardViewProps {
  fullName: string;
}

const SitterDashboardView = ({ fullName }: SitterDashboardViewProps) => {
  const firstName = fullName?.split(" ")[0] || "dort";
  const { user } = useAuth();
  const navigate = useNavigate();

  const [pending, setPending] = useState<PendingBooking[]>([]);
  const [confirmed, setConfirmed] = useState<ConfirmedBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formState, setFormState] = useState<FormState>({});
  const [updating, setUpdating] = useState(false);
  const [sitterProfileId, setSitterProfileId] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  const [activeBooking, setActiveBooking] = useState<ActiveBooking | null>(null);
  const [showLongSessionWarning, setShowLongSessionWarning] = useState(false);
  const [viewStats, setViewStats] = useState<{ total: number; last_7_days: number; today: number; yesterday: number; last_view_at: string | null } | null>(null);

  const updateFormState = (bookingId: string, updates: Partial<FormState>) => {
    setFormState((prev) =>
      prev.respondingId && prev.respondingId !== bookingId && updates.respondingId === undefined
        ? prev
        : { ...prev, ...updates },
    );
  };

  const resetFormState = () => setFormState({});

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
    setError(null);

    try {
      const { data: spId, error: spErr } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
      if (spErr) throw spErr;
      if (!spId) {
        setError("Sitter-Profil nicht gefunden. Bitte kontaktiere den Support.");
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

      const { data, error: bookErr } = await supabase
        .from("bookings")
        .select(
          "id, parent_id, day_of_week, start_time, end_time, message, created_at, status, sitter_earnings, parent_started_at, sitter_started_at, actual_start, parent_ended_at, sitter_ended_at",
        )
        .eq("sitter_profile_id", spId)
        .in("status", ["pending", "confirmed", "active"])
        .order("created_at", { ascending: false });

      if (bookErr) throw bookErr;

      if (data) {
        const parentIds = [...new Set(data.map((b) => b.parent_id))];
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, full_name")
          .in("user_id", parentIds.length > 0 ? parentIds : ["none"]);

        const getName = (pid: string) => profiles?.find((p) => p.user_id === pid)?.full_name ?? "Familie";

        setPending(
          data
            .filter((b) => b.status === "pending")
            .map((b) => ({ ...b, parent_name: getName(b.parent_id) })),
        );
        const confirmedBookings = data.filter((b) => b.status === "confirmed");
        setConfirmed(
          confirmedBookings.map((b) => ({
            id: b.id,
            day_of_week: b.day_of_week,
            start_time: b.start_time,
            end_time: b.end_time,
            parent_name: getName(b.parent_id),
            parent_id: b.parent_id,
            sitter_earnings: b.sitter_earnings,
            parent_started_at: b.parent_started_at,
            sitter_started_at: b.sitter_started_at,
          })),
        );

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

        const total = confirmedBookings.reduce((sum, b) => sum + (b.sitter_earnings ?? 0), 0);
        setMonthlyEarnings(total);
      }
    } catch (err) {
      console.error("Fehler beim Laden der Buchungen:", err);
      setError("Konnte Termine nicht laden. Bitte später erneut versuchen.");
      toast.error("⚠️ Fehler beim Laden");
    } finally {
      setLoading(false);
    }
  };

  const fmt = (t: string) => t.slice(0, 5);

  const isThisWeek = (dayOfWeek: number): boolean => {
    const todayIso = toIsoWeekday(new Date().getDay());
    return dayOfWeek >= todayIso;
  };

  const handleResponse = async (bookingId: string, parentId: string, status: "confirmed" | "rejected") => {
    setUpdating(true);
    const responseNote = formState.responseNote || "";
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
      } catch (err) {
        console.error("Notification error:", err);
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
        } catch (err) {
          console.error("Message error:", err);
        }
      }

      resetFormState();
      fetchBookings();
    }
    setUpdating(false);
  };

  const nextConfirmed = confirmed[0];
  const todayIndex = toIsoWeekday(new Date().getDay());
  const isToday = nextConfirmed && nextConfirmed.day_of_week === todayIndex;

  const handleStartSession = async (bookingId: string) => {
    if (!sitterProfileId) return;
    setUpdating(true);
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

    const { error } = await supabase.from("bookings").update(updateData).eq("id", bookingId);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(
        parentAlreadyStarted
          ? "Einsatz gestartet! ⏱️ Beide Seiten haben bestätigt."
          : "Start bestätigt ✓ — Warte auf Bestätigung der Eltern.",
      );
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

    const { error } = await supabase.from("bookings").update(updateData).eq("id", bookingId);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(
        parentAlreadyEnded
          ? "Einsatz abgeschlossen! ✅"
          : "Ende bestätigt ✓ — Warte auf Bestätigung der Eltern.",
      );
      fetchBookings();
    }
    setUpdating(false);
  };

  // Öffnet das Gespräch mit dieser Familie, falls es schon eins gibt. Sonst die Liste.
  const openConversation = async (parentId: string) => {
    if (!user) return;
    const { data } = await supabase
      .from("conversations")
      .select("id")
      .eq("parent_id", parentId)
      .eq("sitter_user_id", user.id)
      .maybeSingle();
    navigate(data?.id ? `/nachrichten?conv=${data.id}` : "/nachrichten");
  };

  const weekCount = confirmed.filter((c) => isThisWeek(c.day_of_week)).length;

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
        <div className="relative px-4 pt-5 pb-8 max-w-lg mx-auto space-y-4">
        {/* HEADER */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <Mascot pose="neutral" size={44} />
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">
                {new Date().toLocaleDateString("de-DE", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
              <h1 className="text-2xl font-bold text-slate-800 tracking-tight leading-tight">{firstName}</h1>
            </div>
          </div>
          <Link to="/sitter/profil">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center hover:scale-105 transition-transform">
              <UserIcon className="w-5 h-5 text-primary" strokeWidth={1.5} />
            </div>
          </Link>
        </motion.div>

        {/* ERROR */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-rose-50 border-2 border-rose-200 rounded-2xl p-4"
          >
            <p className="text-sm font-bold text-rose-900">⚠️ {error}</p>
            <button
              onClick={() => fetchBookings()}
              className="text-xs text-rose-600 font-bold mt-2 hover:underline"
            >
              Erneut versuchen
            </button>
          </motion.div>
        )}

        {/* AKTIVER EINSATZ — kompakt */}
        {activeBooking && !activeBooking.sitter_ended_at && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 p-4 text-white shadow-lg"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <p className="text-xs font-bold uppercase tracking-widest text-white/80">Einsatz läuft</p>
                </div>
                <p className="font-bold text-lg truncate">{activeBooking.parent_name}</p>
                <LiveTimer startTime={activeBooking.actual_start} className="text-white text-sm mt-0.5" />
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                {activeBooking.parent_ended_at && (
                  <p className="text-xs font-bold text-emerald-50 text-right">✅ Eltern fertig</p>
                )}
                <Button
                  size="sm"
                  onClick={() => handleEndSession(activeBooking.id)}
                  disabled={updating}
                  className="rounded-xl font-bold bg-white/20 hover:bg-white/30 text-white border-0"
                >
                  <Square className="w-3 h-3 mr-1" />
                  Beenden
                </Button>
              </div>
            </div>
            {showLongSessionWarning && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="mt-3 pt-3 border-t border-white/20 text-xs font-bold text-white/90"
              >
                ⏰ Über 6 Stunden — vergiss nicht zu beenden!
              </motion.div>
            )}
          </motion.div>
        )}

        {/* OFFENE ANFRAGEN */}
        {!loading && pending.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              <div className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">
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
                  className="bg-white border-2 border-rose-100 rounded-2xl p-4"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center shrink-0">
                      <UserIcon className="w-4 h-4 text-rose-500" strokeWidth={1.5} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-slate-800 text-sm truncate">{b.parent_name}</p>
                      <p className="text-xs font-bold text-slate-500">
                        {DAYS[b.day_of_week]}, {fmt(b.start_time)} – {fmt(b.end_time)} Uhr
                      </p>
                    </div>
                    <span className="text-xs font-bold text-slate-500 shrink-0">
                      {new Date(b.created_at).toLocaleDateString("de-DE", { day: "numeric", month: "short" })}
                    </span>
                  </div>

                  {b.message && formState.respondingId !== b.id && (
                    <div className="mb-3 px-3 py-2 bg-slate-50 rounded-xl text-xs text-slate-600 italic flex gap-2 items-start">
                      <MessageSquare className="w-3 h-3 shrink-0 mt-0.5 text-slate-500" />
                      „{b.message}"
                    </div>
                  )}

                  {/* Quick Message */}
                  <div className="mb-3">
                    <button
                      type="button"
                      onClick={() => openConversation(b.parent_id)}
                      className="w-full text-xs font-bold py-2 px-3 rounded-xl bg-sky-50 text-sky-600 hover:bg-sky-100 transition flex items-center justify-center gap-1.5"
                    >
                      <MessageSquare className="w-3 h-3" />
                      Nachricht
                    </button>
                  </div>

                  <AnimatePresence mode="wait">
                    {formState.respondingId !== b.id ? (
                      <motion.div key="actions" className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleResponse(b.id, b.parent_id, "confirmed")}
                          disabled={updating}
                          className="rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs h-9"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Zusagen
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setFormState({ respondingId: b.id, responseNote: "" })}
                          className="rounded-2xl font-bold border-slate-200 text-xs h-9"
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
                          value={formState.responseNote || ""}
                          onChange={(e) => updateFormState(b.id, { responseNote: e.target.value })}
                          className="rounded-xl border-slate-100 bg-slate-50 resize-none text-sm"
                          rows={2}
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleResponse(b.id, b.parent_id, "rejected")}
                            disabled={updating}
                            variant="destructive"
                            className="rounded-2xl font-bold text-xs h-9"
                          >
                            {updating && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                            Ablehnen
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={resetFormState}
                            className="rounded-2xl text-slate-500 text-xs h-9"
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

        {/* NÄCHSTER EINSATZ — kompakt */}
        {!activeBooking && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            {nextConfirmed ? (
              <div className="rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 p-5 text-white">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold uppercase tracking-widest text-white/60 mb-1">
                      {isToday ? "Heute" : "Nächster Einsatz"}
                    </p>
                    <p className="font-bold text-lg truncate">{nextConfirmed.parent_name}</p>
                    <p className="text-white/70 text-sm font-bold mt-1">
                      {DAYS[nextConfirmed.day_of_week]}, {fmt(nextConfirmed.start_time)} – {fmt(nextConfirmed.end_time)} Uhr
                    </p>
                  </div>
                  {isToday && !nextConfirmed.sitter_started_at && (
                    <Button
                      size="sm"
                      onClick={() => handleStartSession(nextConfirmed.id)}
                      disabled={updating}
                      className="rounded-xl font-bold bg-emerald-500 hover:bg-emerald-400 text-white border-0 shrink-0"
                    >
                      <Play className="w-3 h-3 mr-1.5" />
                      Start
                    </Button>
                  )}
                </div>
                {isToday && nextConfirmed.sitter_started_at && !nextConfirmed.parent_started_at && (
                  <p className="text-xs text-white/70 font-bold mt-3 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block" />
                    Warte auf Eltern…
                  </p>
                )}
                {isToday && nextConfirmed.parent_started_at && (
                  <p className="text-xs text-emerald-400 font-bold mt-3">✓ Eltern warten auf dich</p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-50 border-2 border-slate-100 p-6 text-center">
                <Mascot pose="encouraging" size={56} className="mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">Starte deine erste Buchung</p>
                <p className="text-xs text-slate-600 mt-2 mb-4">
                  Dein Profil sieht gut aus! Hier sind die nächsten Schritte:
                </p>
                <ul className="text-xs text-slate-600 space-y-1.5 mb-4 text-left max-w-xs mx-auto">
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-600 font-bold">✓</span>
                    <span>Profil angelegt</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">☐</span>
                    <span>{SITTER_STEP_SUBMIT_DOCUMENTS}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">☐</span>
                    <span>Verfügbarkeit setzen</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">☐</span>
                    <span>Fähigkeiten auswählen</span>
                  </li>
                </ul>
                <Link to="/sitter/profil" className="block">
                  <Button className="w-full rounded-xl font-bold bg-sky-500 hover:bg-sky-600 text-white">
                    ✏️ Profil vervollständigen
                  </Button>
                </Link>
              </div>
            )}
          </motion.div>
        )}

        {/* STATS */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white border-2 border-slate-100 p-4 h-full">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center mb-2">
              <Euro className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">Verdient</p>
            <p className="text-2xl font-bold text-slate-800 mt-0.5">{monthlyEarnings.toFixed(0)} €</p>
            <p className="text-xs text-slate-500 mt-0.5">Diesen Monat</p>
          </div>
          <Link to="/buchungen" className="block">
            <div className="rounded-2xl bg-white border-2 border-slate-100 p-4 hover:border-sky-200 hover:shadow-sm transition-all h-full">
              <div className="w-9 h-9 rounded-xl bg-sky-50 flex items-center justify-center mb-2">
                <Calendar className="w-4 h-4 text-sky-600" />
              </div>
              <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">Termine diese Woche</p>
              <p className="text-2xl font-bold text-slate-800 mt-0.5">{weekCount}</p>
              <p className="text-xs text-slate-500 mt-0.5">Alle anschauen</p>
            </div>
          </Link>
        </div>

        {/* WEITERE TERMINE — Tabelle */}
        {confirmed.length > 1 && (
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase text-slate-500 tracking-widest px-1">Weitere Termine</p>
            <div className="rounded-2xl border-2 border-slate-100 overflow-hidden bg-white">
              <div className="grid grid-cols-[auto_1fr_auto] gap-3 px-3 py-2 bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wide">
                <div className="w-14">Wann</div>
                <div>Familie</div>
                <div className="text-right w-16">€</div>
              </div>
              {confirmed.slice(1).map((b, idx) => (
                <motion.div
                  key={b.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: idx * 0.04 }}
                  onClick={() => navigate(`/buchungen/${b.id}`)}
                  className="grid grid-cols-[auto_1fr_auto] gap-3 px-3 py-3 items-center border-b border-slate-50 last:border-b-0 hover:bg-slate-50 transition-colors cursor-pointer group"
                >
                  <div className="text-xs font-bold text-slate-700 w-14 leading-tight">
                    {DAYS[b.day_of_week]}
                    <br />
                    <span className="text-slate-500 font-medium">{fmt(b.start_time)}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-800 truncate">{b.parent_name}</p>
                    <p className="text-xs text-slate-500 font-medium">bis {fmt(b.end_time)} Uhr</p>
                  </div>
                  <div className="text-right w-16 shrink-0 flex items-center justify-end gap-1">
                    <span className="text-xs font-bold text-emerald-600">
                      {b.sitter_earnings != null ? `${b.sitter_earnings.toFixed(0)}€` : "—"}
                    </span>
                    <ChevronRight className="w-3 h-3 text-slate-400 group-hover:text-slate-600" />
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* QUICK ACTIONS */}
        <div className="flex gap-2">
          <Link to="/buchungen" className="flex-1">
            <Button className="w-full rounded-2xl font-bold bg-sky-100 hover:bg-sky-200 text-sky-700 border-0">
              <Calendar className="w-4 h-4 mr-2" />
              Alle Termine
            </Button>
          </Link>
          <Link to="/nachrichten" className="flex-1">
            <Button className="w-full rounded-2xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border-0">
              <MessageSquare className="w-4 h-4 mr-2" />
              Nachrichten
            </Button>
          </Link>
        </div>

        {/* PROFIL-AUFRUFE — nur wenn > 5 */}
        {viewStats && viewStats.total > 5 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-white border-2 border-slate-100 p-4"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-slate-500" />
                <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">Profil-Aufrufe</p>
              </div>
              {viewStats.today > viewStats.yesterday && viewStats.today > 0 && (
                <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />+{viewStats.today - viewStats.yesterday}
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-2 rounded-xl bg-primary/5">
                <p className="text-lg font-bold text-primary">{viewStats.today}</p>
                <p className="text-xs font-bold text-slate-500 mt-0.5">Heute</p>
              </div>
              <div className="text-center p-2 rounded-xl bg-slate-100">
                <p className="text-lg font-bold text-slate-800">{viewStats.last_7_days}</p>
                <p className="text-xs font-bold text-slate-500 mt-0.5">7 Tage</p>
              </div>
              <div className="text-center p-2 rounded-xl bg-slate-50">
                <p className="text-lg font-bold text-slate-800">{viewStats.total}</p>
                <p className="text-xs font-bold text-slate-500 mt-0.5">Gesamt</p>
              </div>
            </div>
          </motion.div>
        )}

        {/* FOUNDER NOTE */}
        <FounderNote
          storageKey="pioneer_card_sitter_dismissed"
          footer={
            <button
              onClick={() => setShowFeedback(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 transition-colors"
            >
              Fragen und Ideen: Schreib mir
            </button>
          }
        />

        {loading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-slate-600" />
          </div>
        )}

        <FeedbackDialog open={showFeedback} onOpenChange={setShowFeedback} />
        </div>
      </div>
    </AppShell>
  );
};

export default SitterDashboardView;
