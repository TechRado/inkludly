import { Shield } from "lucide-react";
import { Link } from "react-router-dom";

const DsgvoNotice = () => (
  <div className="flex items-start gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
    <Shield className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
    <p className="text-[11px] font-medium text-emerald-800 leading-relaxed">
      Alle sensiblen Daten werden <span className="font-bold">AES-256 verschlüsselt</span> gespeichert
      und DSGVO-konform verarbeitet.{" "}
      <Link to="/datenschutz" className="underline font-bold hover:text-emerald-900">
        Mehr erfahren →
      </Link>
    </p>
  </div>
);

export default DsgvoNotice;
