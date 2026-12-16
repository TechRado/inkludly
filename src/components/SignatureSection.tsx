import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Zap, Shield, PenTool, FileText, Mail, AlertCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { loadProfilePrivate, saveProfilePrivate } from "@/lib/privateProfile";
import { logAccess } from "@/lib/auditLog";
import SignaturePadModal from "@/components/SignaturePadModal";
import { Button } from "@/components/ui/button";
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

interface Props {
  /** Eigentümer-Rolle (für Audit-Log) */
  role?: "eltern" | "fachkraft";
}

/**
 * Klare Zwei-Wege-Darstellung der Unterschrift.
 * - Digital (im Profil gespeichert, keine Einreichung bei der Pflegekasse)
 * - Handschriftlich (optional, nötig für DRV V0060 §126a BGB)
 */
export default function SignatureSection({ role = "eltern" }: Props) {
  const { user, profile } = useAuth();
  const [signature, setSignature] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadProfilePrivate(user.id)
      .then((p) => {
        setSignature(p.signature_data ?? null);
        // updated_at nicht in interface — wir holen es separat falls nötig.
      })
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
      userRole: role,
      reason: "legal_signature_§39_SGB_XI",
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
        <h3 className="font-heading font-bold text-lg text-slate-900">
          Unterschrift erforderlich — zwei Wege
        </h3>
      </div>
      <p className="text-sm text-slate-700 leading-relaxed">
        Du kannst eine Unterschrift hinterlegen. Wähle einen Weg:
      </p>

      {/* DIGITAL */}
      <div className="border-2 border-emerald-300 bg-emerald-50/60 rounded-2xl p-5">
        <h4 className="font-bold text-emerald-900 flex items-center gap-2 mb-3">
          <CheckCircle2 className="w-5 h-5" /> Digital bestätigen (empfohlen)
        </h4>
        <ul className="space-y-1.5 text-sm text-emerald-900 mb-4">
          <li className="flex gap-2"><Zap className="w-4 h-4 mt-0.5 shrink-0" />Schneller & sofort erledigt</li>
          <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />Wird in deinem Profil gespeichert</li>
          <li className="flex gap-2"><Shield className="w-4 h-4 mt-0.5 shrink-0" />Audit-Log: Zeitstempel und App-Version, ohne IP und ohne PDF-Hash</li>
          <li className="flex gap-2"><PenTool className="w-4 h-4 mt-0.5 shrink-0" />Einmal zeichnen und im Profil speichern</li>
        </ul>

        {loading ? (
          <div className="h-10 rounded-lg bg-emerald-100 animate-pulse" />
        ) : signature ? (
          <div className="bg-white rounded-xl p-3 border border-emerald-200">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Gespeicherte Unterschrift
            </p>
            <img src={signature} alt="Unterschrift" className="max-h-20" />
            {savedAt && (
              <p className="text-xs text-slate-500 mt-2">
                Gespeichert am {savedAt.toLocaleDateString("de-DE")}
              </p>
            )}
            <div className="flex gap-2 mt-3">
              <Button size="sm" variant="outline" onClick={() => setOpen(true)} className="rounded-lg">
                <PenTool className="w-4 h-4 mr-1" /> Neu zeichnen
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setDeleteOpen(true)} className="rounded-lg text-rose-600 hover:text-rose-700">
                <Trash2 className="w-4 h-4 mr-1" /> Löschen
              </Button>
            </div>
          </div>
        ) : (
          <Button onClick={() => setOpen(true)} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold">
            <PenTool className="w-4 h-4 mr-2" /> Jetzt digital unterschreiben
          </Button>
        )}
      </div>

      {/* HANDSCHRIFT */}
      <div className="border-2 border-slate-200 bg-slate-50/60 rounded-2xl p-5">
        <h4 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
          <PenTool className="w-5 h-5" /> Handschriftlich auf Papier (optional)
        </h4>
        <ul className="space-y-1.5 text-sm text-slate-700">
          <li className="flex gap-2"><FileText className="w-4 h-4 mt-0.5 shrink-0" />Nur wenn du Papier-Kopien für dein Archiv brauchst</li>
          <li className="flex gap-2"><Mail className="w-4 h-4 mt-0.5 shrink-0" />Aufwändiger (ausdrucken + Post)</li>
          <li className="flex gap-2"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />Pflicht für DRV-Rentenantrag V0060 (§126a BGB)</li>
        </ul>
      </div>

      {/* INFO BOXEN */}
      <div className="bg-sky-50 border-l-4 border-sky-500 rounded-r-xl p-4">
        <h5 className="font-bold text-sky-900 flex items-center gap-2 mb-1 text-sm">
          <Shield className="w-4 h-4" /> Pflegekasse
        </h5>
        <p className="text-sm text-sky-900">
          inkludly reicht die Unterschrift nicht ein und sagt nicht zu, dass eine Pflegekasse sie akzeptiert.{" "}
          Gespeichert werden Zeitstempel und App-Version im Audit-Log. Eine IP-Adresse und ein
          SHA-256-Hash eines PDFs werden nicht erfasst.{" "}
          <Link to="/datenschutz" className="underline font-semibold">
            Datenschutzerklärung
          </Link>
        </p>
      </div>

      <div className="bg-amber-50 border-l-4 border-amber-500 rounded-r-xl p-4 space-y-2">
        <h5 className="font-bold text-amber-900 flex items-center gap-2 text-sm">
          <AlertCircle className="w-4 h-4" /> DRV-Rentenantrag V0060
        </h5>
        <p className="text-sm text-amber-900">
          ❌ Digital reicht <span className="font-bold">nicht</span> — die DRV verlangt Papier (§126a BGB).
        </p>
        <div className="text-sm text-amber-900 space-y-1">
          <p><span className="font-bold">Option A:</span> V0060 ausdrucken, handschriftlich unterschreiben, per Post.</p>
          <p><span className="font-bold">Option B (empfohlen):</span> Online-Portal der DRV mit elektronischem Personalausweis (eID).</p>
        </div>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unterschrift wirklich löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Deine digitale Unterschrift wird dauerhaft entfernt. Sie muss neu gezeichnet werden, wenn du sie wieder im Profil hinterlegen willst.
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
