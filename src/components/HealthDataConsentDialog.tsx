import { useState } from "react";
import { Shield, FileText, ExternalLink } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { recordHealthConsent, recordChildHealthConsent } from "@/lib/dsgvo";

interface HealthDataConsentDialogProps {
  open: boolean;
  userId: string;
  /** Wenn gesetzt → per-Kind Consent (Art. 9 DSGVO, Zweckbindung). Sonst global (legacy). */
  childId?: string | null;
  onConsent: () => void;
  onCancel: () => void;
}

const HealthDataConsentDialog = ({ open, userId, childId, onConsent, onCancel }: HealthDataConsentDialogProps) => {
  const [saving, setSaving] = useState(false);

  const handleConsent = async () => {
    setSaving(true);
    const { error } = childId
      ? await recordChildHealthConsent(userId, childId)
      : await recordHealthConsent(userId);
    if (error) {
      toast.error("Fehler beim Speichern der Einwilligung");
      setSaving(false);
      return;
    }
    setSaving(false);
    onConsent();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 px-4 pb-4"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="bg-white rounded-3xl max-w-md w-full shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="p-6 pb-0">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
                <Shield className="w-7 h-7 text-emerald-600" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 mb-1">
                Einwilligung Gesundheitsdaten
              </h2>
              <p className="text-sm text-muted-foreground">
                Gemäß Art. 9 Abs. 2 lit. a DSGVO
              </p>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-2xl p-4 space-y-3 text-sm text-slate-700 leading-relaxed">
                <p>
                  Um die bestmögliche Betreuung für Ihr Kind zu gewährleisten, verarbeiten wir folgende
                  besondere Kategorien personenbezogener Daten:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-600">
                  <li>Diagnosen & Förderbedarfe</li>
                  <li>Pflegegrad</li>
                  <li>Krankenkasse & Versicherungsnummer</li>
                  <li>Besondere Betreuungshinweise</li>
                </ul>
                <p>
                  Krankenkasse, Versicherungsnummer und Betreuungshinweise werden auf unserem Server
                  zusätzlich <strong>AES-256 verschlüsselt</strong>. Diagnosen, Förderbedarfe und Pflegegrad
                  sind durch Zugriffsregeln geschützt, aber nicht zusätzlich verschlüsselt. Sehen können die
                  Daten nur Sie selbst und die Administratoren von inkludly.
                </p>
              </div>

              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                <p>
                  Sie können diese Einwilligung jederzeit auf der Seite Ihres Kindes widerrufen.{" "}
                  <Link to="/datenschutz" className="underline font-semibold hover:text-foreground inline-flex items-center gap-0.5">
                    Datenschutzerklärung <ExternalLink className="w-3 h-3" />
                  </Link>
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="p-6 pt-0 space-y-2">
              <button
                onClick={handleConsent}
                disabled={saving}
                className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-base hover:bg-slate-800 transition-all disabled:opacity-50"
              >
                {saving ? "Wird gespeichert…" : "Ich willige ein"}
              </button>
              <button
                onClick={onCancel}
                className="w-full text-slate-500 py-3 rounded-2xl font-bold text-sm hover:text-slate-600 transition-colors"
              >
                Abbrechen
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default HealthDataConsentDialog;
