import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  CalendarCheck,
  Clock,
  Euro,
  CheckCircle2,
  XCircle,
  Sparkles,
  Upload,
  ArrowRight,
  User as UserIcon,
  Loader2,
  MessageSquare,
  ClipboardEdit,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import AppShell from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import ManualTrackingDialog from "@/components/ManualTrackingDialog";
import PendingTrackingsList from "@/components/PendingTrackingsList";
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
  const [showTrackingDialog, setShowTrackingDialog] = useState(false);
  const [trackingKey, setTrackingKey] = useState(0);
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    if (user) fetchBookings();
  }, [user]);

  const fetchBookings = async () => {
    if (!user) return;
    setLoading(true);

    // Get sitter_profile_id
    const { data: spId } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
    if (!spId) {
      setLoading(false);
      return;
    }
    setSitterProfileId(spId);

    const { data } = await supabase
      .from("bookings")
      .select("id, parent_id, day_of_week, start_time, end_time, message, created_at, status")
      .eq("sitter_profile_id", spId)
      .in("status", ["pending", "confirmed"])
      .order("created_at", { ascending: false });

    if (data) {
      const parentIds = [...new Set(data.map((b) => b.parent_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", parentIds.length > 0 ? parentIds : ["none"]);

      const getName = (pid: string) => profiles?.find((p) => p.user_id === pid)?.full_name ?? "Familie";

      setPending(data.filter((b) => b.status === "pending").map((b) => ({ ...b, parent_name: getName(b.parent_id) })));
      setConfirmed(
        data
          .filter((b) => b.status === "confirmed")
          .map((b) => ({
            id: b.id,
            day_of_week: b.day_of_week,
            start_time: b.start_time,
            end_time: b.end_time,
            parent_name: getName(b.parent_id),
          })),
      );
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

      // Notify parent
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

      // Send chat notification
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

  return (
    <AppShell>
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-10"
        >
          <div>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-foreground">
              Hallo {firstName}! 👋
            </h1>
            <p className="text-muted-foreground text-[15px] mt-1">Schön, dass du da bist.</p>
          </div>
        </motion.div>

        {/* Gründer-Story Card */}
        {!pioneerDismissed && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05 }}
            className="p-5 bg-gradient-to-br from-emerald-50/60 to-rose-50/40 rounded-3xl border-2 border-emerald-100 relative"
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
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-black text-foreground">Schön, dass du da bist! 🎉</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Ich bin selbst pflegender Papa und ich weiß: Unser Mental Load ist oft am Limit. Ich wollte eine Plattform schaffen, die nur für uns ist. Eine, die uns Arbeit abnimmt, anstatt neue zu schaffen.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  inkludly soll uns helfen, Anträge zu meistern und sicherzustellen, dass unsere Kinder in den besten Händen sind – damit wir auch mal für einen Abend nicht „nur" Eltern sein müssen, sondern einfach wir selbst.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Hinter inkludly steht kein Konzern. Es ist mein Herzensprojekt. Da ich alles allein aufbaue, brauche ich dich: Falls irgendwas nicht funktioniert oder du eine Idee hast – schreib mir! Als Pionier nutzt du alles kostenlos, denn dein Feedback ist mein wichtigster Kompass.
                </p>
                <button
                  onClick={() => setShowFeedback(true)}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
                >
                  ✉️ Feedback direkt an mich
                </button>
              </div>
            </div>
          </motion.div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {/* Nächster Einsatz */}
          {nextConfirmed && (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.05 }}
              className="md:col-span-2"
            >
              <div className="rounded-[2rem] bg-gradient-to-br from-primary to-primary/70 p-7 text-primary-foreground shadow-lg relative overflow-hidden">
                <div className="absolute -top-16 -right-16 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
                <div className="relative z-10">
                  <div className="flex items-center gap-2 mb-3 text-primary-foreground/80 text-[12px] font-bold uppercase tracking-widest">
                    <CalendarCheck className="w-4 h-4" /> Nächster Einsatz
                  </div>
                  <h2 className="text-2xl font-extrabold mb-1">{nextConfirmed.parent_name}</h2>
                  <p className="text-primary-foreground/80 text-[15px]">
                    {DAYS[nextConfirmed.day_of_week]}, {fmt(nextConfirmed.start_time)} – {fmt(nextConfirmed.end_time)}{" "}
                    Uhr
                  </p>
                  <Link to="/sitter/profil">
                    <Button
                      variant="secondary"
                      className="mt-5 rounded-2xl font-bold bg-white/20 hover:bg-white/30 text-primary-foreground border-0 backdrop-blur-sm"
                    >
                      Alle Termine <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}

          {/* Offene Anfragen */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="md:col-span-2"
          >
            <div className="rounded-[2rem] bg-card border border-border shadow-sm p-6">
              <div className="flex items-center gap-2 mb-5 text-muted-foreground text-[12px] font-bold uppercase tracking-widest">
                <Sparkles className="w-4 h-4" /> Offene Anfragen
                {pending.length > 0 && (
                  <span className="ml-auto bg-destructive text-destructive-foreground text-[11px] font-bold w-6 h-6 rounded-full flex items-center justify-center">
                    {pending.length}
                  </span>
                )}
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : pending.length === 0 ? (
                <p className="text-muted-foreground text-[14px] text-center py-6">Keine offenen Anfragen 🎉</p>
              ) : (
                <div className="space-y-4">
                  {pending.map((b) => (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      key={b.id}
                      className="p-4 bg-accent/30 rounded-2xl border border-border"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-card flex items-center justify-center shadow-sm border border-border">
                          <UserIcon className="w-5 h-5 text-muted-foreground" strokeWidth={1.5} />
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-foreground text-[15px]">{b.parent_name}</p>
                          <span className="flex items-center gap-1 text-[13px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-lg w-fit mt-1">
                            <Clock className="w-3.5 h-3.5" />
                            {DAYS[b.day_of_week]}, {fmt(b.start_time)} – {fmt(b.end_time)}
                          </span>
                          <p className="text-[10px] text-muted-foreground mt-1">
                            Eingegangen: {new Date(b.created_at).toLocaleDateString("de-DE")}
                          </p>
                        </div>
                      </div>

                      {/* Message from parent */}
                      {b.message && respondingId !== b.id && (
                        <div className="mt-3 p-3 bg-card rounded-xl border border-border flex gap-2 text-[13px] text-muted-foreground italic">
                          <MessageSquare className="w-4 h-4 text-muted-foreground/50 mt-0.5 shrink-0" />"{b.message}"
                        </div>
                      )}

                      {/* Quick actions or expanded response */}
                      <AnimatePresence>
                        {respondingId !== b.id ? (
                          <div className="flex gap-2 mt-3">
                            <Button
                              size="sm"
                              onClick={() => handleResponse(b.id, b.parent_id, "confirmed")}
                              disabled={updating}
                              className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold flex-1"
                            >
                              <CheckCircle2 className="w-4 h-4 mr-1" /> Zusagen
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setRespondingId(b.id)}
                              className="rounded-xl font-bold flex-1 border-border"
                            >
                              <XCircle className="w-4 h-4 mr-1" /> Ablehnen
                            </Button>
                          </div>
                        ) : (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            className="mt-4 space-y-3 pt-3 border-t border-border"
                          >
                            <div className="space-y-1.5">
                              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                                Grund / Nachricht (optional)
                              </label>
                              <Textarea
                                placeholder="z.B. Ich bin an dem Tag leider nicht verfügbar..."
                                value={responseNote}
                                onChange={(e) => setResponseNote(e.target.value)}
                                className="rounded-xl border-border bg-card resize-none text-sm"
                                rows={2}
                              />
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleResponse(b.id, b.parent_id, "rejected")}
                                disabled={updating}
                                variant="destructive"
                                className="rounded-xl font-bold flex-1"
                              >
                                {updating && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />}
                                Ablehnen
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setRespondingId(null);
                                  setResponseNote("");
                                }}
                                className="rounded-xl text-muted-foreground"
                              >
                                Abbrechen
                              </Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Confirmed upcoming */}
          {confirmed.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="md:col-span-2"
            >
              <div className="rounded-[2rem] bg-card border border-border shadow-sm p-6">
                <div className="flex items-center gap-2 mb-4 text-muted-foreground text-[12px] font-bold uppercase tracking-widest">
                  <CalendarCheck className="w-4 h-4" /> Bestätigte Termine
                </div>
                <div className="space-y-3">
                  {confirmed.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 bg-accent/20 rounded-xl border border-border flex items-center gap-3"
                    >
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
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
              </div>
            </motion.div>
          )}

          {/* Pending Manual Trackings */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="md:col-span-2"
          >
            <div className="rounded-[2rem] bg-card border border-border shadow-sm p-6">
              <div className="flex items-center gap-2 mb-4 text-muted-foreground text-[12px] font-bold uppercase tracking-widest">
                <ClipboardEdit className="w-4 h-4" /> Einsatz-Nacherfassungen
              </div>
              <PendingTrackingsList key={trackingKey} onUpdate={() => setTrackingKey((k) => k + 1)} />
              <Button
                variant="outline"
                onClick={() => setShowTrackingDialog(true)}
                className="w-full mt-4 rounded-2xl font-bold border-border"
              >
                <ClipboardEdit className="w-4 h-4 mr-2" />
                Einsatz manuell nacherfassen
              </Button>
            </div>
          </motion.div>
        </div>

        {/* Profile link */}
        <div className="text-center mt-10">
          <Link
            to="/sitter/profil"
            className="text-xs font-bold text-muted-foreground hover:text-foreground flex items-center justify-center gap-1 transition-colors"
          >
            Profil bearbeiten <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <ManualTrackingDialog
          open={showTrackingDialog}
          onOpenChange={setShowTrackingDialog}
          onCreated={() => setTrackingKey((k) => k + 1)}
        />
        <FeedbackDialog open={showFeedback} onOpenChange={setShowFeedback} />
      </div>
    </AppShell>
  );
};

export default SitterDashboardView;
