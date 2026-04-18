import { useState, useEffect } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface ConfirmationLog {
  id: string;
  confirmedAt: string;
  fullName: string;
}

export interface PreviewItem {
  label: string;
  value: string;
  highlight?: boolean;
}

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** e.g. "Verhinderungspflege-Antrag" | "V0060" | "Pflegekassen-Abrechnung" */
  documentType: string;
  /** Optional: key data shown above the legal text (Empfänger, Zeitraum, Betrag …). */
  previewItems?: PreviewItem[];
  /** Called only after the confirmation row was successfully written. */
  onConfirmed: (log: ConfirmationLog) => Promise<void> | void;
}

const APP_VERSION =
  (import.meta.env.VITE_APP_VERSION as string | undefined) ?? "1.0.0";

async function fetchClientIp(): Promise<string | null> {
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    if (!res.ok) return null;
    const json = (await res.json()) as { ip?: string };
    return json.ip ?? null;
  } catch {
    return null;
  }
}

export default function SubmitConfirmationModal({
  open,
  onOpenChange,
  documentType,
  previewItems,
  onConfirmed,
}: Props) {
  const { user, profile } = useAuth();
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fullName = (profile?.full_name ?? "").trim() || "[Name nicht hinterlegt]";

  useEffect(() => {
    if (open) {
      setAgreed(false);
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!agreed || submitting) return;
    if (!user) {
      toast.error("Du musst angemeldet sein, um den Antrag zu bestätigen.");
      return;
    }
    setSubmitting(true);
    try {
      const ip = await fetchClientIp();
      const { data, error } = await supabase
        .from("confirmation_logs")
        .insert({
          user_id: user.id,
          full_name: fullName,
          document_type: documentType,
          ip_address: ip,
          app_version: APP_VERSION,
        })
        .select("id, confirmed_at, full_name")
        .single();

      if (error || !data) {
        console.error("[SubmitConfirmationModal] insert failed", { error, documentType });
        toast.error(
          "Bestätigung konnte nicht gespeichert werden. Bitte versuche es erneut oder kontaktiere den Support.",
        );
        setSubmitting(false);
        return;
      }

      await onConfirmed({
        id: data.id,
        confirmedAt: data.confirmed_at,
        fullName: data.full_name,
      });
      onOpenChange(false);
    } catch (err) {
      console.error("[SubmitConfirmationModal] unexpected error", err);
      toast.error(
        "Bestätigung konnte nicht gespeichert werden. Bitte versuche es erneut oder kontaktiere den Support.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="rounded-[2rem] border-2 border-emerald-100 max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                Rechtsverbindlich
              </span>
              <DialogTitle className="text-xl font-black text-slate-800">
                Antrag bestätigen
              </DialogTitle>
            </div>
          </div>
          <DialogDescription className="text-sm text-slate-500 pt-1">
            Bitte sorgfältig lesen — diese Erklärung ist verbindlich.
          </DialogDescription>
        </DialogHeader>

        {previewItems && previewItems.length > 0 && (
          <div className="rounded-2xl border-2 border-slate-100 bg-white p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">
              Vorschau · Antragsdaten
            </p>
            <div className="flex flex-col gap-2">
              {previewItems.map((item, i) => (
                <div key={i} className="flex items-start justify-between gap-3">
                  <span className="text-xs text-slate-400 font-bold shrink-0">
                    {item.label}
                  </span>
                  <span
                    className={`text-sm text-right break-words min-w-0 ${
                      item.highlight
                        ? "font-black text-emerald-600"
                        : "font-bold text-slate-700"
                    }`}
                  >
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div
          className="rounded-2xl bg-emerald-50/50 border border-emerald-100 p-4 text-sm leading-relaxed text-slate-700 select-text"
          aria-readonly
        >
          Ich, <strong className="text-emerald-700 font-black">{fullName}</strong>, bestätige hiermit, dass alle Angaben in diesem Antrag
          wahrheitsgemäß, vollständig und korrekt sind. Ich autorisiere die Übermittlung dieses
          Antrags in meinem Namen. Mir ist bewusst, dass falsche Angaben gegenüber Behörden und
          Pflegekassen rechtliche Konsequenzen haben können.
        </div>

        <label
          className={`flex items-start gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-colors ${
            agreed
              ? "border-emerald-300 bg-emerald-50/50"
              : "border-slate-100 hover:border-emerald-200 hover:bg-emerald-50/30"
          }`}
        >
          <Checkbox
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
            disabled={submitting}
            className="mt-0.5"
          />
          <span className="text-sm font-medium text-slate-700 leading-relaxed">
            Ich habe die obige Erklärung gelesen und stimme ausdrücklich zu.
          </span>
        </label>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
            type="button"
            className="rounded-2xl text-slate-500"
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!agreed || submitting}
            className="h-12 rounded-2xl font-black bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-200 text-white"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Wird bestätigt…
              </>
            ) : (
              "🚀 Verbindlich absenden"
            )}
          </Button>
        </div>

        <p className="text-[11px] text-slate-400 text-center">
          🔒 Diese Bestätigung wird mit Zeitstempel gespeichert.
        </p>
      </DialogContent>
    </Dialog>
  );
}
