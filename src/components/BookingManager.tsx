import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  MessageSquare,
  Sparkles,
  CalendarCheck,
  User as UserIcon,
  Pen,
  Play,
  Square,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import SignaturePad from "@/components/SignaturePad";
import { useAuth } from "@/hooks/useAuth";
import { DAYS_SHORT } from "@/lib/dateUtils";
import { billableHours, formatTimeRange } from "@/lib/timeRange";

// ISO order (Monday = 0), matching bookings.day_of_week.
const DAYS = DAYS_SHORT;

type BookingStatus = "pending" | "confirmed" | "rejected" | "completed" | "cancelled" | "no_show" | "active";

interface Booking {
  id: string;
  parent_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  ends_next_day?: boolean;
  status: BookingStatus;
  message: string | null;
  response_note: string | null;
  created_at: string;
  parent_name?: string;
  actual_start?: string | null;
  actual_end?: string | null;
  sitter_confirmed_at?: string | null;
  parent_started_at?: string | null;
  sitter_started_at?: string | null;
  parent_ended_at?: string | null;
  sitter_ended_at?: string | null;
}

interface BookingManagerProps {
  sitterProfileId: string;
}

const BookingManager = ({ sitterProfileId }: BookingManagerProps) => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseNote, setResponseNote] = useState("");
  const [updating, setUpdating] = useState(false);
  const [completeDialogBooking, setCompleteDialogBooking] = useState<Booking | null>(null);
  const [signatureConfirmed, setSignatureConfirmed] = useState(false);
  const [sitterSignature, setSitterSignature] = useState<string | null>(null);
  const [loadingSignature, setLoadingSignature] = useState(false);

  useEffect(() => {
    fetchBookings();
  }, [sitterProfileId]);

  const fetchBookings = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bookings")
      .select("*")
      .eq("sitter_profile_id", sitterProfileId)
      .in("status", ["pending", "confirmed", "active", "completed"])
      .order("created_at", { ascending: false });

    if (data) {
      const parentIds = [...new Set(data.map((b) => b.parent_id))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", parentIds.length > 0 ? parentIds : ["none"]);

      const enriched: Booking[] = data.map((b) => ({
        ...b,
        status: b.status as BookingStatus,
        parent_name: profiles?.find((p) => p.user_id === b.parent_id)?.full_name ?? "Unbekannte Familie",
      }));
      setBookings(enriched);
    }
    setLoading(false);
  };

  const handleResponse = async (bookingId: string, status: "confirmed" | "rejected") => {
    setUpdating(true);
    const { error } = await supabase
      .from("bookings")
      .update({ status, response_note: responseNote })
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: status === "confirmed" ? "Termin bestätigt! ✨" : "Anfrage abgelehnt." });
      setRespondingId(null);
      setResponseNote("");
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleStartSession = async (bookingId: string) => {
    setUpdating(true);
    const booking = bookings.find((b) => b.id === bookingId);
    const parentAlreadyStarted = !!booking?.parent_started_at;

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
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      if (parentAlreadyStarted) {
        toast({ title: "Einsatz gestartet! ⏱️", description: "Beide Seiten haben bestätigt." });
      } else {
        toast({ title: "Start bestätigt ✓", description: "Warte auf Bestätigung der Eltern." });
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleEndSession = async (bookingId: string) => {
    setUpdating(true);
    const booking = bookings.find((b) => b.id === bookingId);
    const parentAlreadyEnded = !!booking?.parent_ended_at;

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
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      if (parentAlreadyEnded) {
        toast({ title: "Einsatz beendet! ✅", description: "Beide Seiten bestätigt – Einsatz ist abrechnungsfähig." });
      } else {
        toast({ title: "Ende bestätigt ✓", description: "Warte auf Bestätigung der Eltern." });
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  const openCompleteDialog = async (booking: Booking) => {
    setCompleteDialogBooking(booking);
    setSignatureConfirmed(false);
    setLoadingSignature(true);
    if (user) {
      const { data } = await supabase.from("profiles").select("signature_data").eq("user_id", user.id).single();
      setSitterSignature((data as any)?.signature_data ?? null);
    }
    setLoadingSignature(false);
  };

  const handleComplete = async () => {
    if (!completeDialogBooking) return;
    setUpdating(true);
    const booking = completeDialogBooking;

    const { data: sitterProfile } = await supabase
      .from("sitter_profiles")
      .select("hourly_rate")
      .eq("id", sitterProfileId)
      .single();

    const rate = sitterProfile?.hourly_rate ?? 0;
    const hours = billableHours(booking.start_time, booking.end_time, booking.ends_next_day);
    const total = hours * rate;

    const { error } = await supabase
      .from("bookings")
      .update({
        status: "completed" as any,
        hourly_rate_at_booking: rate,
        total_price: Math.round(total * 100) / 100,
        sitter_signature_confirmed_at: new Date().toISOString(),
      } as any)
      .eq("id", booking.id);

    if (error) {
      toast({ title: "Fehler", variant: "destructive" });
    } else {
      toast({ title: "Einsatz abgeschlossen! 💰", description: "Der Leistungsnachweis wurde generiert." });
      setCompleteDialogBooking(null);
      fetchBookings();
    }
    setUpdating(false);
  };

  const handleConfirmTime = async (bookingId: string) => {
    setUpdating(true);
    const booking = bookings.find((b) => b.id === bookingId);
    const { error } = await supabase
      .from("bookings")
      .update({ sitter_confirmed_at: new Date().toISOString() } as any)
      .eq("id", bookingId);

    if (error) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Zeit bestätigt! ✅", description: "Der Einsatz ist jetzt für die Abrechnung freigegeben." });
      if (user && booking) {
        try {
          const { data: existing } = await supabase
            .from("conversations")
            .select("id")
            .eq("parent_id", booking.parent_id)
            .eq("sitter_user_id", user.id)
            .maybeSingle();

          let convId = existing?.id;
          if (!convId) {
            const { data: created } = await supabase
              .from("conversations")
              .insert({ parent_id: booking.parent_id, sitter_user_id: user.id })
              .select("id")
              .single();
            convId = created?.id;
          }

          if (convId) {
            const day = DAYS[booking.day_of_week];
            const time = `${formatTimeRange(booking.start_time, booking.end_time, booking.ends_next_day)}`;
            await supabase.from("messages").insert({
              conversation_id: convId,
              sender_id: user.id,
              content: `✅ Ich habe die Zeit für den Einsatz am ${day} (${time}) bestätigt. Der Einsatz ist jetzt für deine Abrechnung freigegeben.`,
            });
          }
        } catch (e) {
          // Non-critical
        }
      }
      fetchBookings();
    }
    setUpdating(false);
  };

  const formatDuration = (start: string | null | undefined, end: string | null | undefined) => {
    if (!start || !end) return "–";
    const s = new Date(start);
    const e = new Date(end);
    const diffMs = e.getTime() - s.getTime();
    const hours = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    return `${hours}h ${mins}min`;
  };


  const pending = bookings.filter((b) => b.status === "pending");
  const confirmed = bookings.filter((b) => b.status === "confirmed");
  const active = bookings.filter((b) => b.status === "active");
  const awaitingConfirmation = bookings.filter((b) => b.status === "completed" && !b.sitter_confirmed_at);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-rose-400" />
        <p className="text-sm text-slate-500 mt-2 font-medium">Anfragen werden geladen...</p>
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="text-center py-12 px-4">
        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-slate-100">
          <Sparkles className="w-8 h-8 text-slate-200" />
        </div>
        <p className="text-slate-500 font-bold text-lg">Alles erledigt!</p>
        <p className="text-slate-500 text-sm mt-1">Aktuell hast du keine offenen Anfragen. Zeit zum Durchatmen! ☕</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {pending.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-1">
            <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            <h3 className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">Ganz neu bei dir</h3>
          </div>

          <div className="space-y-4">
            {pending.map((b) => (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                key={b.id}
                className="bg-orange-50/50 border border-orange-100 rounded-2xl p-5 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm border border-orange-100">
                      <UserIcon className="w-6 h-6 text-orange-400" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="font-bold text-slate-800 text-base">{b.parent_name}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-[13px] font-bold text-orange-600 bg-orange-100/50 px-2 py-0.5 rounded-lg">
                          <Clock className="w-3.5 h-3.5" />
                          {DAYS[b.day_of_week]}, {formatTimeRange(b.start_time, b.end_time, b.ends_next_day)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!respondingId && (
                    <Button
                      onClick={() => setRespondingId(b.id)}
                      className="bg-white hover:bg-orange-500 hover:text-white text-orange-600 border border-orange-200 rounded-xl font-bold shadow-sm transition-all"
                    >
                      Antworten
                    </Button>
                  )}
                </div>

                <AnimatePresence>
                  {b.message && respondingId !== b.id && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mt-4 p-4 bg-white/80 rounded-xl border border-orange-100/50 flex gap-3 italic text-slate-600 text-[14px] leading-relaxed"
                    >
                      <MessageSquare className="w-4 h-4 text-orange-300 mt-1 shrink-0" />"{b.message}"
                    </motion.div>
                  )}

                  {respondingId === b.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="mt-6 space-y-4 pt-4 border-t border-orange-100"
                    >
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-orange-600 uppercase tracking-wider">
                          Deine Nachricht an die Familie
                        </label>
                        <Textarea
                          placeholder="Hallo! Ich freue mich auf euch. Wir können uns gerne..."
                          value={responseNote}
                          onChange={(e) => setResponseNote(e.target.value)}
                          className="rounded-xl border-orange-200 focus:ring-orange-500 bg-white resize-none"
                          rows={3}
                        />
                      </div>
                      <div className="flex flex-wrap gap-3">
                        <Button
                          onClick={() => handleResponse(b.id, "confirmed")}
                          disabled={updating}
                          className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl px-6"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" /> Termin annehmen
                        </Button>
                        <Button
                          variant="ghost"
                          onClick={() => handleResponse(b.id, "rejected")}
                          disabled={updating}
                          className="text-slate-500 hover:text-rose-500 font-bold"
                        >
                          Ablehnen
                        </Button>
                        <Button
                          variant="link"
                          onClick={() => {
                            setRespondingId(null);
                            setResponseNote("");
                          }}
                          className="text-slate-500 ml-auto"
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
        </div>
      )}

      {/* Confirmed bookings — with Start Session */}
      {confirmed.length > 0 && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center gap-2 px-1">
            <h3 className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">Nächste Termine</h3>
          </div>

          <div className="space-y-3">
            {confirmed.map((b) => {
              const sitterStarted = !!b.sitter_started_at;
              const parentStarted = !!b.parent_started_at;

              return (
                <div
                  key={b.id}
                  className="bg-white border border-slate-100 rounded-2xl p-4 shadow-sm"
                >
                  <div className="flex items-center gap-4 w-full">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100">
                      <CalendarCheck className="w-5 h-5 text-emerald-500" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-slate-700">{b.parent_name}</p>
                      <p className="text-xs font-medium text-slate-500">
                        {DAYS[b.day_of_week]}, {formatTimeRange(b.start_time, b.end_time, b.ends_next_day)}
                      </p>
                    </div>
                  </div>

                  {/* Dual-confirmation feedback */}
                  {parentStarted && !sitterStarted && (
                    <p className="text-xs text-emerald-600 font-medium mt-2">✅ Eltern haben gestartet — jetzt du!</p>
                  )}
                  {sitterStarted && !parentStarted && (
                    <p className="text-xs text-amber-600 font-medium mt-2">⏳ Warte auf Bestätigung der Eltern…</p>
                  )}

                  <div className="mt-3 flex items-center gap-3 flex-wrap">
                    {!sitterStarted && (
                      <Button
                        size="sm"
                        onClick={() => handleStartSession(b.id)}
                        disabled={updating}
                        className="bg-blue-500 hover:bg-blue-600 text-white font-bold rounded-xl text-xs"
                      >
                        <Play className="w-3.5 h-3.5 mr-1" /> Einsatz starten
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => openCompleteDialog(b)}
                      className="bg-emerald-50 hover:bg-emerald-500 text-emerald-600 hover:text-white border-emerald-100 font-bold rounded-xl transition-all text-xs"
                    >
                      Einsatz abschließen
                    </Button>
                    <button
                      onClick={() =>
                        toast({ title: "Stornierung", description: "Bitte kontaktiere die Familie direkt im Chat." })
                      }
                      className="p-2 text-slate-600 hover:text-rose-400 transition-colors"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active bookings — with End Session */}
      {active.length > 0 && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center gap-2 px-1">
            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
            <h3 className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">Laufende Einsätze</h3>
          </div>

          <div className="space-y-3">
            {active.map((b) => {
              const sitterEnded = !!b.sitter_ended_at;
              const parentEnded = !!b.parent_ended_at;

              return (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={b.id}
                  className="bg-blue-50/50 border border-blue-100 rounded-2xl p-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                      <Play className="w-5 h-5 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-slate-700">{b.parent_name}</p>
                      <p className="text-xs text-blue-600 font-medium mt-0.5">
                        ⏱️ Läuft seit: {b.actual_start ? formatDuration(b.actual_start, null) : "–"}
                      </p>
                    </div>
                  </div>

                  {parentEnded && !sitterEnded && (
                    <p className="text-xs text-emerald-600 font-medium mt-2">✅ Eltern haben beendet — jetzt du!</p>
                  )}
                  {sitterEnded && !parentEnded && (
                    <p className="text-xs text-amber-600 font-medium mt-2">⏳ Warte auf Bestätigung der Eltern…</p>
                  )}

                  {!sitterEnded && (
                    <div className="mt-3">
                      <Button
                        size="sm"
                        onClick={() => handleEndSession(b.id)}
                        disabled={updating}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs"
                      >
                        <Square className="w-3.5 h-3.5 mr-1" /> Einsatz beenden
                      </Button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* Awaiting Sitter Confirmation */}
      {awaitingConfirmation.length > 0 && (
        <div className="space-y-4 pt-4">
          <div className="flex items-center gap-2 px-1">
            <div className="w-2 h-2 rounded-full bg-amber-500" />
            <h3 className="text-[13px] font-bold text-slate-500 uppercase tracking-widest">Zeit bestätigen</h3>
          </div>

          <div className="space-y-3">
            {awaitingConfirmation.map((b) => (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                key={b.id}
                className="bg-amber-50/50 border border-amber-100 rounded-2xl p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-700">{b.parent_name}</p>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {DAYS[b.day_of_week]}, {formatTimeRange(b.start_time, b.end_time, b.ends_next_day)}
                    </p>
                    {b.actual_start && b.actual_end && (
                      <p className="text-xs font-bold text-amber-600 mt-1">
                        Tatsächliche Dauer: {formatDuration(b.actual_start, b.actual_end)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3">
                  <Button
                    size="sm"
                    onClick={() => handleConfirmTime(b.id)}
                    disabled={updating}
                    className="bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Zeit bestätigen
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      {/* Signature Confirmation Dialog */}
      <Dialog open={!!completeDialogBooking} onOpenChange={(open) => { if (!open) setCompleteDialogBooking(null); }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold">Einsatz abschließen</DialogTitle>
            <DialogDescription>Bestätige mit deiner Unterschrift, dass der Einsatz stattgefunden hat.</DialogDescription>
          </DialogHeader>

          {completeDialogBooking && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl text-sm">
                <p className="font-bold text-slate-700">{completeDialogBooking.parent_name}</p>
                <p className="text-slate-500">
                  {DAYS[completeDialogBooking.day_of_week]}, {formatTimeRange(completeDialogBooking.start_time, completeDialogBooking.end_time, completeDialogBooking.ends_next_day)}
                </p>
              </div>

              {loadingSignature ? (
                <div className="flex justify-center py-4"><Loader2 className="w-6 h-6 animate-spin text-slate-500" /></div>
              ) : sitterSignature ? (
                <div className="space-y-2">
                  <p className="text-sm font-bold text-slate-600">Deine Unterschrift:</p>
                  <div className="bg-white border-2 border-slate-100 rounded-xl p-3 inline-block">
                    <img src={sitterSignature} alt="Unterschrift" className="max-h-[60px]" />
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-sm text-slate-500">Noch keine Unterschrift hinterlegt. Zeichne jetzt:</p>
                  <SignaturePad
                    onSave={async (base64) => {
                      if (!user) return;
                      await supabase.from("profiles").update({ signature_data: base64 } as any).eq("user_id", user.id);
                      setSitterSignature(base64);
                      toast({ title: "Unterschrift gespeichert ✍️" });
                    }}
                  />
                </div>
              )}

              <label className="flex items-start gap-3 cursor-pointer">
                <Checkbox
                  checked={signatureConfirmed}
                  onCheckedChange={(v) => setSignatureConfirmed(!!v)}
                  className="mt-0.5"
                />
                <span className="text-sm text-slate-600">
                  Ich bestätige, dass dieser Einsatz wie angegeben stattgefunden hat.
                </span>
              </label>

              <Button
                onClick={handleComplete}
                disabled={!signatureConfirmed || !sitterSignature || updating}
                className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
              >
                {updating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                Einsatz bestätigen & abschließen
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BookingManager;
