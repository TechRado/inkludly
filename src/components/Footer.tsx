import { Link } from "react-router-dom";
import { Heart } from "lucide-react";

const Footer = () => (
  <footer className="bg-card py-12">
    <div className="rainbow-gradient h-[3px] w-full" />
    <div className="container mx-auto px-4 pt-8">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div>
          <Link to="/" className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-300 to-amber-200 flex items-center justify-center">
              <Heart className="w-4 h-4 text-rose-600" />
            </div>
            <span className="font-heading font-bold text-foreground">Inklusions-Match</span>
          </Link>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Damit Eltern besonderer Kinder wieder Zeit füreinander finden – mit Fachkräften, denen sie vertrauen können.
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
          <p className="text-sm text-muted-foreground">info@inklusions-match.de</p>
          <p className="text-sm text-muted-foreground mt-1">Fragen? Wir helfen gerne. 💛</p>
        </div>
      </div>
      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] text-muted-foreground/50 text-center mb-3">
          Von einem Papa für unsere Community. Gemeinsam für unsere besonderen Kinder. 💛
        </p>
        <p className="text-[11px] text-muted-foreground/60 text-center max-w-2xl mx-auto mb-3">
          Inklusions-Match ist reiner Vermittler. Die Vergütung erfolgt im Rahmen einer Privatvereinbarung direkt zwischen Eltern und Fachkraft. Gesundheitsdaten werden nur mit Einwilligung verarbeitet.
        </p>
        <p className="text-[11px] text-muted-foreground/70 text-center max-w-2xl mx-auto mb-4 font-medium">
          inkludly ist eine Plattform zur Unterstützung der Organisation von Betreuung. Wir erbringen keine Pflegeleistungen und keine Rechtsberatung im Sinne des RDG.
        </p>
        <p className="text-xs text-muted-foreground text-center">
          © {new Date().getFullYear()} Inklusions-Match. Alle Rechte vorbehalten.
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
