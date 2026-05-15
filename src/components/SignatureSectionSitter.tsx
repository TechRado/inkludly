import { useEffect, useState } from "react";
import { CheckCircle2, Zap, Shield, PenTool, Trash2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { loadProfilePrivate, saveProfilePrivate } from "@/lib/privateProfile";
import { logAccess } from "@/lib/auditLog";
import SignaturePadModal from "@/components/SignaturePadModal";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

/**
 * Sitter-Variante der digitalen Unterschrift.
 * Unterschied zur Eltern-Version (SignatureSection):
 * - Wording: Sitter unterschreibt Leistungsnachweise zur Bestätigung der Stunden
 * - Kein DRV/V0060-Block (gilt nur für Eltern als Pflegeperson)
 * - Optional, nicht "erforderlich"
 * - Pflicht-Checkbox, dass Sitter nur tatsächlich geleistete Stunden bestätigt
 */
export default function SignatureSectionSitter() {
  const { user, profile } = useAuth();
  const [signature, setSignature] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [acknowledged, setAcknowledged] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadProfilePrivate(user.id)
      .then((p) => setSignature(p.signature_data ?? null))
      .finally(() => setLoading(false));
  }, [user?.id]);

  async function handleSave(base64: string) {
    if (!user || !profile) return;
    const { error } = await saveProfilePrivate(user.id, profile.id, { signature_data: base64 });
    if (error) {
      toast.error("Fehler beim Speichern der Unterschrift");
      return;
    }
    setSignature(base64);
    setSavedAt(new Date());
    void logAccess("create", "sitter_profile", profile.id, {
      userRole: "fachkraft",
      reason: "sitter_signature_confirmation",
    });
    toast.success("✓ Unterschrift gespeichert");
  }

  async function handleDelete() {
    if (!user || !profile) return;
    const { error } = await saveProfilePrivate(user.id, profile.id, { signature_data: null });
    if (error) {
      toast.error("Fehler beim Löschen");
      return;
    }
    setSignature(null);
    setSavedAt(null);
    toast.success("Unterschrift gelöscht");
  }

  const canDraw = acknowledged || !!signature;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <PenTool className="w-5 h-5 text-violet-600" />
        <h3 className="font-heading font-bold text-lg text-slate-900">
          Deine digitale Unterschrift (optional)
        </h3>
      </div>

      <p className="text-sm text-slate-700 leading-relaxed">
        Mit deiner gespeicherten Unterschrift kannst du Leistungsnachweise direkt in der App
        bestätigen — Eltern reichen diese dann bei der Pflegekasse ein. Du kannst Bestätigungen
        auch immer einzeln bestätigen, ohne hier eine Unterschrift zu hinterlegen.
      </p>

      <div className="border-2 border-violet-200 bg-violet-50/60 rounded-2xl p-5">
        <h4 className="font-bold text-violet-900 flex items-center gap-2 mb-3">
          <Zap className="w-5 h-5" /> Was passiert mit deiner Unterschrift?
        </h4>
        <ul className="space-y-1.5 text-sm text-violet-900 mb-4">
          <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />Wird nur auf Leistungsnachweisen verwendet, die du explizit bestätigst</li>
          <li className="flex gap-2"><Shield className="w-4 h-4 mt-0.5 shrink-0" />AES-256 verschlüsselt gespeichert, mit Audit-Trail</li>
          <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />Du kannst sie jederzeit löschen oder neu zeichnen</li>
        </ul>

        {!signature && (
          <label className="flex items-start gap-3 p-3 rounded-xl bg-white/80 border border-violet-200 mb-3 cursor-pointer">
            <Checkbox
              checked={acknowledged}
              onCheckedChange={(v) => setAcknowledged(v === true)}
              className="mt-0.5"
            />
            <span className="text-sm text-slate-700 leading-relaxed">
              Ich bestätige, dass ich mit meiner Unterschrift nur tatsächlich geleistete Stunden
              gegenzeichne und für die Richtigkeit der Angaben einstehe.
            </span>
          </label>
        )}

        {loading ? (
          <div className="h-10 rounded-lg bg-violet-100 animate-pulse" />
        ) : signature ? (
          <div className="bg-white rounded-xl p-3 border border-violet-200">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Gespeicherte Unterschrift
            </p>
            <img src={signature} alt="Unterschrift" className="max-h-20" />
            {savedAt && (
              <p className="text-xs text-slate-500 mt-2">
                Gespeichert am {savedAt.toLocaleDateString("de-DE")}
              </p>
            )}
            <div className="flex gap-2 mt-3 flex-wrap">
              <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="rounded-lg">
                <PenTool className="w-4 h-4 mr-1" /> Neu zeichnen
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDeleteOpen(true)} className="rounded-lg text-rose-600 hover:text-rose-700">
                <Trash2 className="w-4 h-4 mr-1" /> Löschen
              </Button>
            </div>
          </div>
        ) : (
          <Button
            onClick={() => setOpen(true)}
            disabled={!canDraw}
            className="w-full bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold disabled:opacity-50"
          >
            <PenTool className="w-4 h-4 mr-2" />
            {canDraw ? "Jetzt unterschreiben" : "Bitte zuerst bestätigen"}
          </Button>
        )}
      </div>

      <div className="bg-amber-50 border-l-4 border-amber-500 rounded-r-xl p-4">
        <h5 className="font-bold text-amber-900 flex items-center gap-2 mb-1 text-sm">
          <AlertCircle className="w-4 h-4" /> Wichtig
        </h5>
        <p className="text-sm text-amber-900">
          Du kannst Leistungsnachweise auch ohne hinterlegte Unterschrift bestätigen — pro
          Einsatz mit einem Klick. Die hinterlegte Unterschrift erspart dir nur das wiederholte
          Zeichnen.
        </p>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unterschrift wirklich löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Deine digitale Unterschrift wird dauerhaft entfernt. Du kannst Leistungsnachweise
              weiterhin einzeln bestätigen oder eine neue Unterschrift zeichnen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-rose-600 hover:bg-rose-700">
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SignaturePadModal open={open} onOpenChange={setOpen} initialValue={signature} onSave={handleSave} />
    </div>
  );
}
