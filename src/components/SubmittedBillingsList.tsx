import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Download, FileText, Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type SubmissionStatus = "generated" | "submitted" | "paid";

interface SubmittedRow {
  id: string;
  created_at: string;
  total_amount: number;
  booking_count: number;
  period_start: string | null;
  period_end: string | null;
  pdf_file_path: string | null;
  sitter_name: string;
  submission_status: SubmissionStatus;
}

const STATUS_META: Record<SubmissionStatus, { label: string; emoji: string; classes: string; next: SubmissionStatus }> = {
  generated: {
    label: "Generiert",
    emoji: "🔵",
    classes: "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200",
    next: "submitted",
  },
  submitted: {
    label: "Eingereicht",
    emoji: "🟡",
    classes: "bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200",
    next: "paid",
  },
  paid: {
    label: "Bezahlt",
    emoji: "🟢",
    classes: "bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200",
    next: "generated",
  },
};

interface Props {
  reloadKey?: number;
}

const fmtMonth = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("de-DE", { month: "long", year: "numeric" });
};

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
};

export default function SubmittedBillingsList({ reloadKey = 0 }: Props) {
  const { user } = useAuth();
  const [rows, setRows] = useState<SubmittedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const fetchRows = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    // Get billing_history with their submissions to derive sitter_profile_id
    const { data: historyRaw, error } = await supabase
      .from("billing_history")
      .select("id, created_at, total_amount, booking_count, period_start, period_end, pdf_file_path, submission_status")
      .eq("parent_id", user.id)
      .order("created_at", { ascending: false });
    const history = historyRaw as unknown as Array<Record<string, unknown>> | null;

    if (error || !history) {
      setRows([]);
      setLoading(false);
      return;
    }

    if (history.length === 0) {
      setRows([]);
      setLoading(false);
      return;
    }

    // Find sitter_profile_id per billing_history via billing_submissions
    const billingIds = history.map((h) => h.id as string);
    const { data: subs } = await supabase
      .from("billing_submissions" as never)
      .select("billing_history_id, sitter_profile_id")
      .in("billing_history_id", billingIds);

    const sitterByBilling = new Map<string, string>();
    (subs ?? []).forEach((s: { billing_history_id: string; sitter_profile_id: string }) => {
      if (!sitterByBilling.has(s.billing_history_id)) {
        sitterByBilling.set(s.billing_history_id, s.sitter_profile_id);
      }
    });

    // Resolve sitter names
    const sitterIds = [...new Set(sitterByBilling.values())];
    let nameMap = new Map<string, string>();
    if (sitterIds.length > 0) {
      const { data: sitters } = await supabase
        .from("sitter_profiles")
        .select("id, profiles!inner(full_name)")
        .in("id", sitterIds);

      (sitters ?? []).forEach((s: { id: string; profiles: { full_name: string } | { full_name: string }[] }) => {
        const name = Array.isArray(s.profiles) ? s.profiles[0]?.full_name : s.profiles?.full_name;
        nameMap.set(s.id, name ?? "Sitter");
      });
    }

    // Only show rows that have submissions (= new workflow)
    const enriched: SubmittedRow[] = history
      .filter((h) => sitterByBilling.has(h.id as string))
      .map((h) => ({
        id: h.id as string,
        created_at: h.created_at as string,
        total_amount: Number(h.total_amount ?? 0),
        booking_count: (h.booking_count as number) ?? 0,
        period_start: (h.period_start as string | null) ?? null,
        period_end: (h.period_end as string | null) ?? null,
        pdf_file_path: (h.pdf_file_path as string | null) ?? null,
        sitter_name: nameMap.get(sitterByBilling.get(h.id as string)!) ?? "Sitter",
        submission_status: ((h.submission_status as SubmissionStatus) ?? "generated") as SubmissionStatus,
      }));

    setRows(enriched);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows, reloadKey]);

  const downloadPdf = async (row: SubmittedRow) => {
    if (!row.pdf_file_path) {
      toast.error("Keine PDF-Datei verfügbar.");
      return;
    }
    setDownloadingId(row.id);
    try {
      const { data, error } = await supabase.storage
        .from("billing-pdfs")
        .createSignedUrl(row.pdf_file_path, 60);
      if (error || !data?.signedUrl) throw error ?? new Error("no url");
      window.open(data.signedUrl, "_blank");
    } catch {
      toast.error("Download fehlgeschlagen.");
    } finally {
      setDownloadingId(null);
    }
  };

  const cancelSubmission = async (row: SubmittedRow) => {
    if (!user) return;
    setCancellingId(row.id);
    try {
      // 1. Look up ALL submissions (source_type, source_id, sitter_profile_id) BEFORE deleting
      const { data: subs } = await supabase
        .from("billing_submissions" as never)
        .select("source_type, source_id, sitter_profile_id")
        .eq("billing_history_id", row.id);

      const submissions = (subs ?? []) as Array<{
        source_type: string;
        source_id: string;
        sitter_profile_id: string;
      }>;

      const sitterProfileIds = [...new Set(submissions.map((s) => s.sitter_profile_id))];

      // 2. Resolve sitter user_ids via sitter_profiles → profiles
      let sitterUserIds: string[] = [];
      if (sitterProfileIds.length > 0) {
        const { data: sitterRows } = await supabase
          .from("sitter_profiles")
          .select("id, profiles!inner(user_id)")
          .in("id", sitterProfileIds);

        sitterUserIds = (sitterRows ?? [])
          .map((s: { profiles: { user_id: string } | { user_id: string }[] }) => {
            const p = Array.isArray(s.profiles) ? s.profiles[0] : s.profiles;
            return p?.user_id;
          })
          .filter((uid): uid is string => Boolean(uid));
      }

      // 3. Delete PDF (best-effort)
      if (row.pdf_file_path) {
        await supabase.storage.from("billing-pdfs").remove([row.pdf_file_path]);
      }

      // 4. Delete submissions then billing_history
      const { error: subErr } = await supabase
        .from("billing_submissions" as never)
        .delete()
        .eq("billing_history_id", row.id);
      if (subErr) throw subErr;

      const { error: histErr } = await supabase
        .from("billing_history")
        .delete()
        .eq("id", row.id);
      if (histErr) throw histErr;

      // 5. Record cancellations so sitters can see "Wieder offen" badge per entry
      if (submissions.length > 0) {
        const cancellations = submissions.map((s) => ({
          source_type: s.source_type,
          source_id: s.source_id,
          sitter_profile_id: s.sitter_profile_id,
          parent_id: user.id,
        }));
        const { error: cancelErr } = await supabase
          .from("billing_cancellations" as never)
          .insert(cancellations as never);
        if (cancelErr) console.error("[cancelSubmission] cancellations failed", cancelErr);
      }

      // 6. Send notifications to affected sitters (best-effort)
      if (sitterUserIds.length > 0) {
        const monthLabel = fmtMonth(row.period_start);
        const amountLabel = `${row.total_amount.toFixed(2).replace(".", ",")} €`;
        const notifs = sitterUserIds.map((uid) => ({
          user_id: uid,
          title: "Abrechnung storniert",
          body: `Eine Abrechnung über ${row.booking_count} Einsätze (${amountLabel}, ${monthLabel}) wurde von den Eltern zurückgenommen. Deine Stunden sind wieder als „offen" markiert.`,
          link: "/buchungen",
        }));
        const { error: notifErr } = await supabase.from("notifications").insert(notifs);
        if (notifErr) console.error("[cancelSubmission] notify failed", notifErr);
      }

      toast.success("Antrag storniert. Einsätze sind wieder offen.");
      setRows((prev) => prev.filter((x) => x.id !== row.id));
    } catch (e) {
      console.error("[cancelSubmission]", e);
      toast.error("Stornierung fehlgeschlagen.");
    } finally {
      setCancellingId(null);
    }
  };

  const cycleStatus = async (row: SubmittedRow) => {
    const next = STATUS_META[row.submission_status].next;
    // optimistic update
    setRows((prev) => prev.map((x) => (x.id === row.id ? { ...x, submission_status: next } : x)));

    const patch: Record<string, unknown> = { submission_status: next };
    if (next === "paid") {
      patch.paid_at = new Date().toISOString();
      patch.is_paid = true;
    } else if (row.submission_status === "paid") {
      // moving away from paid
      patch.paid_at = null;
      patch.is_paid = false;
    }

    const { error } = await supabase
      .from("billing_history")
      .update(patch as never)
      .eq("id", row.id);

    if (error) {
      // revert
      setRows((prev) =>
        prev.map((x) => (x.id === row.id ? { ...x, submission_status: row.submission_status } : x)),
      );
      toast.error("Status konnte nicht aktualisiert werden.");
      return;
    }

    if (next === "paid") {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
      toast.success("🎉 Geld ist da! Glückwunsch!");
    } else if (next === "submitted") {
      toast.success("Status: Eingereicht 📮");
    } else {
      toast.success("Status zurückgesetzt");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Lade eingereichte Anträge…
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="p-5 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-center">
        <FileText className="w-5 h-5 text-slate-300 mx-auto mb-1.5" />
        <p className="text-xs text-slate-500 font-medium">
          Noch keine Anträge eingereicht.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div
          key={r.id}
          className="flex items-center gap-3 p-4 bg-white border-2 border-slate-100 rounded-2xl hover:border-emerald-200 transition-colors"
        >
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-700 truncate">
              {r.sitter_name} · {fmtMonth(r.period_start)}
            </p>
            <p className="text-[11px] text-slate-400 font-medium truncate">
              {r.booking_count} Einsätze · {r.total_amount.toFixed(2).replace(".", ",")} € · Generiert am {fmtDate(r.created_at)}
            </p>
            <button
              onClick={() => cycleStatus(r)}
              title="Klicken, um Status zu wechseln"
              className={`mt-1.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border transition-colors ${STATUS_META[r.submission_status].classes}`}
            >
              <span>{STATUS_META[r.submission_status].emoji}</span>
              {STATUS_META[r.submission_status].label}
            </button>
          </div>
          <button
            onClick={() => downloadPdf(r)}
            disabled={downloadingId === r.id || !r.pdf_file_path}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-full hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {downloadingId === r.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            PDF
          </button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <button
                disabled={cancellingId === r.id}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border-2 border-slate-200 text-slate-600 text-xs font-bold rounded-full hover:border-rose-300 hover:text-rose-600 transition-colors disabled:opacity-50"
                title="Antrag stornieren"
              >
                {cancellingId === r.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Undo2 className="w-3.5 h-3.5" />
                )}
                Storno
              </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Antrag wirklich stornieren?</AlertDialogTitle>
                <AlertDialogDescription>
                  Wenn du diesen Antrag noch nicht an die Krankenkasse versendet hast,
                  kannst du ihn hier zurücknehmen. Die {r.booking_count} zugehörigen
                  Einsätze werden danach wieder als <strong>offen</strong> angezeigt
                  und können neu abgerechnet werden. Die generierte PDF wird gelöscht.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => cancelSubmission(r)}
                  className="bg-rose-600 hover:bg-rose-700"
                >
                  Ja, stornieren
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      ))}
    </div>
  );
}
