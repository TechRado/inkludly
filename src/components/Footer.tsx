import { Link } from "react-router-dom";
import { Shield } from "lucide-react";

const Footer = () => (
  <footer className="bg-card py-12">
    {/* Rainbow top border */}
    <div className="rainbow-gradient h-[3px] w-full" />
    <div className="container mx-auto px-4 pt-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <Link to="/" className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg hero-gradient flex items-center justify-center">
              <Shield className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-heading font-bold text-foreground">SpezialSitter</span>
          </Link>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Der Marktplatz für Inklusions-Betreuung – kostenlos für Eltern.
          </p>
        </div>
        <div>
          <h4 className="font-heading font-semibold text-foreground mb-3 text-sm">Plattform</h4>
          <div className="flex flex-col gap-2">
            <Link to="/eltern" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Für Eltern</Link>
            <Link to="/sitter" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Für Fachkräfte</Link>
            <Link to="/wie-es-funktioniert" className="text-sm text-muted-foreground hover:text-foreground transition-colors">So funktioniert's</Link>
          </div>
        </div>
        <div>
          <h4 className="font-heading font-semibold text-foreground mb-3 text-sm">Rechtliches</h4>
          <div className="flex flex-col gap-2">
            <Link to="/datenschutz" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Datenschutz</Link>
            <Link to="/impressum" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Impressum</Link>
            <Link to="/agb" className="text-sm text-muted-foreground hover:text-foreground transition-colors">AGB</Link>
          </div>
        </div>
        <div>
          <h4 className="font-heading font-semibold text-foreground mb-3 text-sm">Kontakt</h4>
          <p className="text-sm text-muted-foreground">info@spezialsitter.de</p>
          <p className="text-sm text-muted-foreground mt-1">Fragen? Wir helfen gerne.</p>
        </div>
      </div>
      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] text-muted-foreground/70 leading-relaxed text-center max-w-3xl mx-auto mb-4">
          SpezialSitter ist ein reiner Vermittlungsservice. Es besteht kein Beschäftigungsverhältnis zwischen Fachkräften und der Plattform.
          Eine Haftung für Schäden, die im Rahmen der vermittelten Betreuung entstehen, ist ausgeschlossen.
          Der Abschluss einer geeigneten Haftpflichtversicherung liegt in der Verantwortung der beteiligten Parteien.
          Sensible Gesundheitsdaten (Art. 9 DSGVO) werden nur nach ausdrücklicher Einwilligung erhoben und ausschließlich
          zur Vermittlung passender Betreuungskräfte verarbeitet.
        </p>
        <p className="text-xs text-muted-foreground text-center">
          © {new Date().getFullYear()} SpezialSitter. Alle Rechte vorbehalten.
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
