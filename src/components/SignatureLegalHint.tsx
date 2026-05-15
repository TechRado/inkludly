import { ShieldCheck, AlertTriangle } from "lucide-react";

/**
 * Einheitlicher Rechtshinweis zur Gültigkeit digitaler Signaturen.
 * - ✅ Pflegekasse §39 SGB XI: digitale Bestätigung mit Audit-Trail reicht
 * - ❌ DRV V0060: handschriftliche Unterschrift bzw. Online-Portal mit ELSTER/AusweisApp
 */
export default function SignatureLegalHint({
  variant = "compact",
  className = "",
}: {
  variant?: "compact" | "full";
  className?: string;
}) {
  if (variant === "compact") {
    return (
      <div
        className={`flex items-start gap-2 p-3 bg-sky-50 border border-sky-200 rounded-xl text-[11px] leading-relaxed ${className}`}
      >
        <ShieldCheck className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
        <p className="text-sky-900">
          Deine digitale Bestätigung ist für{" "}
          <span className="font-bold">Pflegekassen-Abrechnungen (§39 SGB XI)</span>{" "}
          rechtsgültig — gespeichert mit Zeitstempel, IP und SHA-256-Hash.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`space-y-2 p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs leading-relaxed ${className}`}
    >
      <div className="flex items-start gap-2">
        <ShieldCheck className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
        <p className="text-sky-900">
          <span className="font-bold">Pflegekasse (§39 SGB XI):</span> Deine
          digitale Bestätigung ist rechtsgültig. Sie wird mit Zeitstempel,
          IP-Adresse, App-Version und SHA-256-Hash des PDFs revisionssicher
          protokolliert (DSGVO Art. 5 Abs. 2).
        </p>
      </div>
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
        <p className="text-amber-900">
          <span className="font-bold">DRV-Rentenantrag V0060:</span> Hier ist
          zusätzlich eine <span className="font-bold">handschriftliche</span>{" "}
          Unterschrift auf dem Ausdruck nötig — oder die Einreichung über das{" "}
          DRV-Online-Portal mit ELSTER/AusweisApp (§126a BGB).
        </p>
      </div>
    </div>
  );
}
