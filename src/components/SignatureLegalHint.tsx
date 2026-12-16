import { Link } from "react-router-dom";
import { ShieldCheck, AlertTriangle } from "lucide-react";

/**
 * Hinweis zur gespeicherten Bestätigung.
 * inkludly reicht nichts bei der Pflegekasse ein.
 * DRV V0060: handschriftliche Unterschrift bzw. Online-Portal mit ELSTER/AusweisApp.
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
        className={`flex items-start gap-2 p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs leading-relaxed ${className}`}
      >
        <ShieldCheck className="w-4 h-4 text-sky-600 mt-0.5 shrink-0" />
        <p className="text-sky-900">
          Deine digitale Bestätigung wird gespeichert. inkludly reicht sie nicht
          bei einer Pflegekasse ein und sagt nicht zu, dass eine Kasse sie akzeptiert.{" "}
          Gespeichert werden Zeitstempel und App-Version im Audit-Log. Eine IP-Adresse
          und ein SHA-256-Hash eines PDFs werden nicht erfasst.{" "}
          <Link to="/datenschutz" className="underline font-semibold">
            Datenschutzerklärung
          </Link>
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
          <span className="font-bold">Pflegekasse:</span> inkludly reicht keine
          Bestätigung ein und sagt nicht zu, dass eine Kasse sie akzeptiert.{" "}
          Gespeichert werden Zeitstempel und App-Version im Audit-Log. Eine IP-Adresse
          und ein SHA-256-Hash eines PDFs werden nicht erfasst.{" "}
          <Link to="/datenschutz" className="underline font-semibold">
            Datenschutzerklärung
          </Link>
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
