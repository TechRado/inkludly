import { useState, useEffect } from "react";
import { format } from "date-fns";
import { de } from "date-fns/locale";
import { CheckCircle2, XCircle, Clock, Loader2, AlertCircle, Info, PenTool } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { loadProfilePrivate } from "@/lib/privateProfile";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { formatTimeRange } from "@/lib/timeRange";


interface PendingTracking {
  id: string;
  parent_id: string;
  sitter_profile_id: string;
  date: string;
  start_time: string;
  end_time: string;
  ends_next_day?: boolean;
  created_by: string;
  status: string;
  parent_confirmed_at: string | null;
  sitter_confirmed_at: string | null;
  notes: string | null;
  created_at: string;
  partner_name: string;
  needs_my_confirmation: boolean;
}

interface PendingTrackingsListProps {
  onUpdate?: () => void;
}

const PendingTrackingsList = ({ onUpdate }: PendingTrackingsListProps) => {
  const { user, roles } = useAuth();
  const isParent = roles.includes("eltern");
  const isSitter = roles.includes("fachkraft");

  const [trackings, setTrackings] = useState<PendingTracking[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [hasSignature, setHasSignature] = useState<boolean | null>(null);

  useEffect(() => {
    if (user) fetchTrackings();
    if (user && isSitter) {
      loadProfilePrivate(user.id)
        .then((p) => setHasSignature(!!p.signature_data))
        .catch(() => setHasSignature(false));
    }
  }, [user, isSitter]);


  const fetchTrackings = async () => {
    if (!user) return;
    setLoading(true);

    const { data } = await supabase
      .from("manual_trackings")
      .select("*")
      .eq("status", "pending_confirmation")
      .order("created_at", { ascending: false });

    if (!data || data.length === 0) {
      setTrackings([]);
      setLoading(false);
      return;
    }

    // Resolve partner names
    const parentIds = [...new Set(data.map(d => d.parent_id))];
    const sitterIds = [...new Set(data.map(d => d.sitter_profile_id))];

    const [{ data: parentProfiles }, { data: sitterProfiles }] = await Promise.all([
      supabase.from("profiles").select("user_id, full_name").in("user_id", parentIds),
      supabase.from("sitter_profiles").select("id, profiles!sitter_profiles_profile_id_fkey(full_name)").in("id", sitterIds),
    ]);

    const parentNameMap = new Map((parentProfiles ?? []).map(p => [p.user_id, p.full_name]));
    const sitterNameMap = new Map((sitterProfiles ?? []).map((s: any) => [s.id, s.profiles?.full_name ?? "Fachkraft"]));

    let sitterProfileId: string | null = null;
    if (isSitter) {
      const { data: spId } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
      sitterProfileId = spId;
    }

    const mapped: PendingTracking[] = data.map(t => {
      const iAmParent = t.parent_id === user.id;
      const iAmSitter = sitterProfileId ? t.sitter_profile_id === sitterProfileId : false;
      const partnerName = iAmParent
        ? sitterNameMap.get(t.sitter_profile_id) ?? "Fachkraft"
        : parentNameMap.get(t.parent_id) ?? "Familie";

      return {
        ...t,
        partner_name: partnerName,
        needs_my_confirmation: (iAmParent && !t.parent_confirmed_at) || (iAmSitter && !t.sitter_confirmed_at),
      };
    });

    setTrackings(mapped);
    setLoading(false);
  };

  const handleConfirm = async (tracking: PendingTracking) => {
    if (!user) return;
    setConfirming(tracking.id);

    const now = new Date().toISOString();
    const iAmParent = tracking.parent_id === user.id;

    const updateData: any = iAmParent
      ? { parent_confirmed_at: now }
      : { sitter_confirmed_at: now };

    // Check if the other side already confirmed
    const otherConfirmed = iAmParent
      ? tracking.sitter_confirmed_at !== null
      : tracking.parent_confirmed_at !== null;

    if (otherConfirmed) {
      updateData.status = "confirmed";
      updateData.confirmed_at = now;
    }

    const { error } = await supabase
      .from("manual_trackings")
      .update(updateData)
      .eq("id", tracking.id);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success(otherConfirmed ? "Einsatz bestätigt! ✅" : "Deine Bestätigung wurde gespeichert.");

      // Notify counterparty
      const notifyUserId = iAmParent ? undefined : tracking.parent_id;
      // For sitter confirming, notify parent
      if (iAmParent && otherConfirmed) {
        // Both confirmed - notify sitter
        const { data: sp } = await supabase
          .from("sitter_profiles")
          .select("profiles!sitter_profiles_profile_id_fkey(user_id)")
          .eq("id", tracking.sitter_profile_id)
          .single();
        const sitterUserId = (sp as any)?.profiles?.user_id;
        if (sitterUserId) {
          await supabase.from("notifications").insert({
            user_id: sitterUserId,
            title: "Einsatz bestätigt ✅",
            body: `Der Einsatz vom ${format(new Date(tracking.date), "dd.MM.yyyy")} wurde von beiden Seiten bestätigt.`,
            link: "/dashboard",
          });
        }
      } else if (!iAmParent) {
        await supabase.from("notifications").insert({
          user_id: tracking.parent_id,
          title: otherConfirmed ? "Einsatz bestätigt ✅" : "Einsatz-Bestätigung eingegangen",
          body: otherConfirmed
            ? `Der Einsatz vom ${format(new Date(tracking.date), "dd.MM.yyyy")} wurde von beiden Seiten bestätigt.`
            : `Die Fachkraft hat den Einsatz vom ${format(new Date(tracking.date), "dd.MM.yyyy")} bestätigt. Bitte bestätige auch du.`,
          link: "/dashboard",
        });
      }

      fetchTrackings();
      onUpdate?.();
    }
    setConfirming(null);
  };

  const handleReject = async (tracking: PendingTracking) => {
    const { error } = await supabase
      .from("manual_trackings")
      .update({ status: "rejected" })
      .eq("id", tracking.id);

    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      toast.success("Einsatz abgelehnt.");
      fetchTrackings();
      onUpdate?.();
    }
  };

  const pendingForMe = trackings.filter(t => t.needs_my_confirmation);
  const waitingForOther = trackings.filter(t => !t.needs_my_confirmation);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-4">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (trackings.length === 0) return null;


  return (
    <div className="space-y-3">
      {/* Items needing my confirmation */}
      {pendingForMe.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase text-amber-600 tracking-wide flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            Deine Bestätigung erforderlich ({pendingForMe.length})
          </p>
          {isSitter && hasSignature === false && (
            <div className="flex items-start gap-2 p-3 rounded-2xl border-2 border-sky-200 bg-sky-50 text-sky-900">
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-sky-600" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold mb-0.5 flex items-center gap-1">
                  <PenTool className="w-3.5 h-3.5" /> Keine Unterschrift hinterlegt
                </p>
                <p>
                  Kein Problem — deine Bestätigung per Klick ist <span className="font-bold">rechtsgültig</span> und wird mit
                  Zeitstempel, IP und App-Version revisionssicher protokolliert (§39 SGB XI).
                  Die Pflegekasse akzeptiert den Leistungsnachweis auch ohne hinterlegte digitale Signatur.
                </p>
                <Link
                  to="/sitter/profil"
                  className="inline-block mt-1 font-bold underline underline-offset-2 hover:text-sky-700"
                >
                  Optional einmal zeichnen →
                </Link>
              </div>
            </div>
          )}
          <AnimatePresence>

            {pendingForMe.map(t => (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="p-4 bg-amber-50 rounded-2xl border-2 border-amber-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-foreground">{t.partner_name}</p>
                    <p className="text-xs text-muted-foreground font-medium mt-0.5">
                      {format(new Date(t.date), "dd.MM.yyyy")} · {formatTimeRange(t.start_time, t.end_time, t.ends_next_day)}
                    </p>
                    {t.notes && (
                      <p className="text-xs text-muted-foreground italic mt-1">"{t.notes}"</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button
                    size="sm"
                    onClick={() => handleConfirm(t)}
                    disabled={confirming === t.id}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold flex-1"
                  >
                    {confirming === t.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
                    Bestätigen
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleReject(t)}
                    className="rounded-xl font-bold"
                  >
                    <XCircle className="w-4 h-4 mr-1" /> Ablehnen
                  </Button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Waiting for other */}
      {waitingForOther.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase text-muted-foreground tracking-wide flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            Wartet auf Gegenpartei ({waitingForOther.length})
          </p>
          {waitingForOther.map(t => (
            <div key={t.id} className="p-3 bg-muted/50 rounded-xl border border-border">
              <p className="text-sm font-bold text-foreground">{t.partner_name}</p>
              <p className="text-xs text-muted-foreground font-medium mt-0.5">
                {format(new Date(t.date), "dd.MM.yyyy")} · {formatTimeRange(t.start_time, t.end_time, t.ends_next_day)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PendingTrackingsList;
