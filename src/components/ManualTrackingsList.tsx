import { useEffect, useMemo, useState } from "react";
import { formatTimeRange } from "@/lib/timeRange";
import { format } from "date-fns";
import { Search, Loader2, Clock, CheckCircle2, XCircle, AlertCircle, ClipboardList, Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface Tracking {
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

type StatusFilter = "all" | "pending" | "confirmed";

interface Props {
  reloadKey?: number;
  onUpdate?: () => void;
}

const ManualTrackingsList = ({ reloadKey, onUpdate }: Props) => {
  const { user, roles } = useAuth();
  const isParent = roles.includes("eltern");
  const isSitter = roles.includes("fachkraft");

  const [trackings, setTrackings] = useState<Tracking[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Tracking | null>(null);
  const [cancelledIds, setCancelledIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (user) fetchTrackings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reloadKey]);

  const fetchTrackings = async () => {
    if (!user) return;
    setLoading(true);

    const { data } = await supabase
      .from("manual_trackings")
      .select("*")
      .order("date", { ascending: false });

    if (!data || data.length === 0) {
      setTrackings([]);
      setLoading(false);
      return;
    }

    const parentIds = [...new Set(data.map((d) => d.parent_id))];
    const sitterIds = [...new Set(data.map((d) => d.sitter_profile_id))];

    const [{ data: parentProfiles }, { data: sitterProfiles }] = await Promise.all([
      supabase.from("profiles").select("user_id, full_name").in("user_id", parentIds),
      supabase
        .from("sitter_profiles")
        .select("id, profiles!sitter_profiles_profile_id_fkey(full_name)")
        .in("id", sitterIds),
    ]);

    const parentNameMap = new Map((parentProfiles ?? []).map((p) => [p.user_id, p.full_name]));
    const sitterNameMap = new Map(
      (sitterProfiles ?? []).map((s: any) => [s.id, s.profiles?.full_name ?? "Fachkraft"]),
    );

    let sitterProfileId: string | null = null;
    if (isSitter) {
      const { data: spId } = await supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id });
      sitterProfileId = spId;
    }

    const mapped: Tracking[] = data.map((t) => {
      const iAmParent = t.parent_id === user.id;
      const iAmSitter = sitterProfileId ? t.sitter_profile_id === sitterProfileId : false;
      const partnerName = iAmParent
        ? sitterNameMap.get(t.sitter_profile_id) ?? "Fachkraft"
        : parentNameMap.get(t.parent_id) ?? "Familie";

      return {
        ...t,
        partner_name: partnerName,
        needs_my_confirmation:
          (iAmParent && !t.parent_confirmed_at) || (iAmSitter && !t.sitter_confirmed_at),
      };
    });

    setTrackings(mapped);

    // Load cancellations to show "Wieder offen" badge for sitter
    const trackingIds = mapped.map((m) => m.id);
    if (trackingIds.length > 0) {
      const { data: cancels } = await supabase
        .from("billing_cancellations" as never)
        .select("source_id")
        .eq("source_type", "manual_tracking")
        .in("source_id", trackingIds);
      if (cancels) {
        setCancelledIds(
          new Set((cancels as { source_id: string }[]).map((c) => c.source_id)),
        );
      }
    }

    setLoading(false);
  };

  const getPartnerUserId = async (t: Tracking, iAmParent: boolean): Promise<string | null> => {
    if (iAmParent) {
      // Partner is sitter → resolve user_id via sitter_profiles → profiles
      const { data } = await supabase
        .from("sitter_profiles")
        .select("profiles!sitter_profiles_profile_id_fkey(user_id)")
        .eq("id", t.sitter_profile_id)
        .maybeSingle();
      return (data as any)?.profiles?.user_id ?? null;
    }
    // Partner is parent → parent_id IS the user_id
    return t.parent_id;
  };

  const notifyPartner = async (
    t: Tracking,
    title: string,
    body: string,
  ) => {
    if (!user) return;
    const iAmParent = t.parent_id === user.id;
    const partnerUserId = await getPartnerUserId(t, iAmParent);
    if (!partnerUserId) return;
    await supabase.from("notifications").insert({
      user_id: partnerUserId,
      title,
      body,
      link: "/abrechnung",
    });
  };

  const handleConfirm = async (t: Tracking) => {
    if (!user) return;
    setConfirming(t.id);
    const now = new Date().toISOString();
    const iAmParent = t.parent_id === user.id;

    const updateData: any = iAmParent ? { parent_confirmed_at: now } : { sitter_confirmed_at: now };
    const otherConfirmed = iAmParent ? !!t.sitter_confirmed_at : !!t.parent_confirmed_at;
    if (otherConfirmed) {
      updateData.status = "confirmed";
      updateData.confirmed_at = now;
    }

    const { error } = await supabase.from("manual_trackings").update(updateData).eq("id", t.id);
    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      const dateStr = format(new Date(t.date), "dd.MM.yyyy");
      const timeStr = `${formatTimeRange(t.start_time, t.end_time, t.ends_next_day)}`;
      if (otherConfirmed) {
        await notifyPartner(
          t,
          "Einsatz bestätigt ✅",
          `Der Einsatz am ${dateStr} (${timeStr}) wurde von beiden Seiten bestätigt.`,
        );
      } else {
        await notifyPartner(
          t,
          "Einsatz wartet auf deine Bestätigung",
          `${iAmParent ? "Die Familie" : "Die Fachkraft"} hat den Einsatz am ${dateStr} (${timeStr}) bestätigt.`,
        );
      }
      toast.success(otherConfirmed ? "Einsatz bestätigt! ✅" : "Bestätigung gespeichert.");
      fetchTrackings();
      onUpdate?.();
    }
    setConfirming(null);
  };

  const handleReject = async () => {
    if (!rejectTarget) return;
    const t = rejectTarget;
    setRejecting(t.id);
    const { error } = await supabase
      .from("manual_trackings")
      .update({ status: "rejected" })
      .eq("id", t.id);
    if (error) {
      toast.error("Fehler: " + error.message);
    } else {
      const dateStr = format(new Date(t.date), "dd.MM.yyyy");
      const timeStr = `${formatTimeRange(t.start_time, t.end_time, t.ends_next_day)}`;
      await notifyPartner(
        t,
        "Einsatz abgelehnt",
        `Der Einsatz am ${dateStr} (${timeStr}) wurde abgelehnt.`,
      );
      toast.success("Einsatz abgelehnt.");
      fetchTrackings();
      onUpdate?.();
    }
    setRejecting(null);
    setRejectTarget(null);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return trackings.filter((t) => {
      if (statusFilter === "pending" && t.status !== "pending_confirmation") return false;
      if (statusFilter === "confirmed" && t.status !== "confirmed") return false;
      if (!q) return true;
      const dateStr = format(new Date(t.date), "dd.MM.yyyy");
      return (
        t.partner_name.toLowerCase().includes(q) ||
        dateStr.includes(q) ||
        (t.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [trackings, search, statusFilter]);

  const counts = useMemo(
    () => ({
      all: trackings.length,
      pending: trackings.filter((t) => t.status === "pending_confirmation").length,
      confirmed: trackings.filter((t) => t.status === "confirmed").length,
    }),
    [trackings],
  );


  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <Loader2 className="w-5 h-5 animate-spin text-slate-600" />
      </div>
    );
  }

  if (trackings.length === 0) {
    return (
      <div className="p-5 bg-slate-50 rounded-2xl border-[3px] border-slate-100 text-center">
        <ClipboardList className="w-7 h-7 text-slate-600 mx-auto mb-2" />
        <p className="text-xs font-bold text-slate-500">Noch keine manuellen Einsätze erfasst</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Suche: Name, Datum, Notiz…"
          className="w-full pl-10 pr-3 py-2.5 rounded-2xl bg-white border-[3px] border-slate-100 focus:border-emerald-300 focus:outline-none text-sm font-medium placeholder:text-slate-600"
        />
      </div>

      {/* Status chips */}
      <div className="flex items-center gap-2 flex-wrap">
        {([
          { key: "all", label: "Alle", count: counts.all },
          { key: "pending", label: "Wartet auf Bestätigung", count: counts.pending },
          { key: "confirmed", label: "Bestätigt", count: counts.confirmed },
        ] as { key: StatusFilter; label: string; count: number }[]).map((chip) => (
          <button
            key={chip.key}
            onClick={() => setStatusFilter(chip.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              statusFilter === chip.key
                ? "bg-slate-800 text-white shadow-sm"
                : "bg-slate-100 text-slate-500 hover:bg-slate-200"
            }`}
          >
            {chip.label}
            <span
              className={`px-1.5 rounded-full text-xs ${
                statusFilter === chip.key ? "bg-white/20 text-white" : "bg-white text-slate-500"
              }`}
            >
              {chip.count}
            </span>
          </button>
        ))}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <p className="text-xs text-slate-500 font-medium text-center py-4">Keine Einträge gefunden.</p>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {filtered.map((t) => {
              const isPending = t.status === "pending_confirmation";
              const isConfirmed = t.status === "confirmed";
              const isRejected = t.status === "rejected";
              const wasCancelled = isSitter && cancelledIds.has(t.id);

              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-4 bg-white rounded-2xl border-[3px] border-slate-100"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-700 truncate">{t.partner_name}</p>
                      <p className="text-xs text-slate-500 font-bold mt-0.5">
                        {format(new Date(t.date), "dd.MM.yyyy")} · {formatTimeRange(t.start_time, t.end_time, t.ends_next_day)}
                      </p>
                      {t.notes && (
                        <p className="text-xs text-slate-500 italic mt-1 line-clamp-2">"{t.notes}"</p>
                      )}
                      {wasCancelled && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-bold whitespace-nowrap mt-2"
                          title="Die Eltern haben die zuvor eingereichte Abrechnung storniert. Diese Stunden sind wieder offen."
                        >
                          <Undo2 className="w-3 h-3" /> Wieder offen — Storno durch Eltern
                        </span>
                      )}
                    </div>

                    {/* Status badge */}
                    {isConfirmed && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold whitespace-nowrap">
                        <CheckCircle2 className="w-3 h-3" /> Bestätigt
                      </span>
                    )}
                    {isPending && !t.needs_my_confirmation && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-50 text-slate-500 text-xs font-bold whitespace-nowrap">
                        <Clock className="w-3 h-3" /> Wartet auf Bestätigung
                      </span>
                    )}
                    {isPending && t.needs_my_confirmation && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold whitespace-nowrap">
                        <AlertCircle className="w-3 h-3" /> Du musst bestätigen
                      </span>
                    )}
                    {isRejected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-600 text-xs font-bold whitespace-nowrap">
                        <XCircle className="w-3 h-3" /> Abgelehnt
                      </span>
                    )}
                  </div>

                  {isPending && t.needs_my_confirmation && (
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => handleConfirm(t)}
                        disabled={confirming === t.id || rejecting === t.id}
                        className="flex-1 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold"
                      >
                        {confirming === t.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 mr-1" /> Bestätigen
                          </>
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setRejectTarget(t)}
                        disabled={confirming === t.id || rejecting === t.id}
                        className="rounded-xl border-rose-200 text-rose-600 hover:bg-rose-50 hover:text-rose-700 font-bold"
                      >
                        {rejecting === t.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 mr-1" /> Ablehnen
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <AlertDialog open={!!rejectTarget} onOpenChange={(open) => !open && setRejectTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Einsatz wirklich ablehnen?</AlertDialogTitle>
            <AlertDialogDescription>
              {rejectTarget && (
                <>
                  Du lehnst den Einsatz mit <strong>{rejectTarget.partner_name}</strong> am{" "}
                  <strong>{format(new Date(rejectTarget.date), "dd.MM.yyyy")}</strong> (
                  {formatTimeRange(rejectTarget.start_time, rejectTarget.end_time, rejectTarget.ends_next_day)}) ab. Dieser Schritt kann nicht
                  rückgängig gemacht werden.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!rejecting}>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleReject();
              }}
              disabled={!!rejecting}
              className="bg-rose-500 hover:bg-rose-600 text-white"
            >
              {rejecting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Ja, ablehnen"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ManualTrackingsList;
