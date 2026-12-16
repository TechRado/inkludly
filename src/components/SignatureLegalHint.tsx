import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

/**
 * Hinweis zur gespeicherten Bestätigung.
 * Dieselben Datenarten wie Abschnitt 9b der Datenschutzerklärung.
 * inkludly reicht nichts bei der Pflegekasse ein.
 */
const STORED_DATA =
  "Gespeichert werden dein Unterschriftsbild und im Protokoll Zeitpunkt, App-Version und Browser-Kennung (User-Agent). Eine IP-Adresse wird nicht erfasst.";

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
          {STORED_DATA}{" "}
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
          {STORED_DATA}{" "}
          <Link to="/datenschutz" className="underline font-semibold">
            Datenschutzerklärung
          </Link>
        </p>
      </div>
    </div>
  );
}
