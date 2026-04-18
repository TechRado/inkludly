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

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** e.g. "Verhinderungspflege-Antrag" | "V0060" | "Pflegekassen-Abrechnung" */
  documentType: string;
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
      <DialogContent className="rounded-2xl max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Antrag bestätigen
          </DialogTitle>
          <DialogDescription>
            Rechtsverbindliche Erklärung — bitte sorgfältig lesen.
          </DialogDescription>
        </DialogHeader>

        <div
          className="rounded-xl border border-border bg-muted/60 p-4 text-sm leading-relaxed text-foreground/90 select-text"
          aria-readonly
        >
          Ich, <strong>{fullName}</strong>, bestätige hiermit, dass alle Angaben in diesem Antrag
          wahrheitsgemäß, vollständig und korrekt sind. Ich autorisiere die Übermittlung dieses
          Antrags in meinem Namen. Mir ist bewusst, dass falsche Angaben gegenüber Behörden und
          Pflegekassen rechtliche Konsequenzen haben können.
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl border border-border hover:border-foreground/20 cursor-pointer transition-colors">
          <Checkbox
            checked={agreed}
            onCheckedChange={(v) => setAgreed(v === true)}
            disabled={submitting}
            className="mt-0.5"
          />
          <span className="text-sm text-foreground/90 leading-relaxed">
            Ich habe die obige Erklärung gelesen und stimme ausdrücklich zu.
          </span>
        </label>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
            type="button"
          >
            Abbrechen
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!agreed || submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Wird bestätigt…
              </>
            ) : (
              "Antrag verbindlich absenden"
            )}
          </Button>
        </div>

        <p className="text-[11px] text-muted-foreground text-center">
          Diese Bestätigung wird mit Zeitstempel gespeichert.
        </p>
      </DialogContent>
    </Dialog>
  );
}
