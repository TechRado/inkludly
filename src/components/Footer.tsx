import { Link } from "react-router-dom";

const Footer = () => (
  <footer className="border-t border-border bg-card py-12">
    <div className="container mx-auto px-5 pt-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
        <div>
          <Link to="/" className="mb-3 inline-block font-display text-h3 text-foreground">
            inkludly
          </Link>
          <p className="text-body-s leading-relaxed text-muted-foreground">
            Damit Eltern besonderer Kinder wieder Zeit füreinander finden – mit Fachkräften, denen sie vertrauen können.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-label text-foreground">Plattform</h4>
          <div className="flex flex-col gap-2">
            <Link to="/eltern" className="link text-body-s">Für Eltern</Link>
            <Link to="/sitter" className="link text-body-s">Für Fachkräfte</Link>
            <Link to="/wie-es-funktioniert" className="link text-body-s">So funktioniert's</Link>
          </div>
        </div>
        <div>
          <h4 className="mb-3 text-label text-foreground">Rechtliches</h4>
          <div className="flex flex-col gap-2">
            <Link to="/datenschutz" className="link text-body-s">Datenschutz</Link>
            <Link to="/impressum" className="link text-body-s">Impressum</Link>
            <Link to="/agb" className="link text-body-s">AGB</Link>
          </div>
        </div>
        <div>
          <h4 className="mb-3 text-label text-foreground">Kontakt</h4>
          <p className="text-body-s text-muted-foreground">info@inkludly.de</p>
          <p className="mt-1 text-body-s text-muted-foreground">Fragen? Wir helfen gerne.</p>
        </div>
      </div>
      <div className="mt-8 border-t border-border pt-6">
        <p className="mb-3 text-center text-caption text-muted-foreground">
          Von einem Papa für unsere Community. Gemeinsam für unsere besonderen Kinder.
        </p>
        <p className="mx-auto mb-3 max-w-measure text-center text-caption text-muted-foreground">
          inkludly ist reiner Vermittler. Die Vergütung erfolgt im Rahmen einer Privatvereinbarung direkt zwischen Eltern und Fachkraft. Gesundheitsdaten werden nur mit Einwilligung verarbeitet.
        </p>
        <p className="mx-auto mb-4 max-w-measure text-center text-caption font-medium text-muted-foreground">
          inkludly ist eine Plattform zur Unterstützung der Organisation von Betreuung. Wir erbringen keine Pflegeleistungen und keine Rechtsberatung im Sinne des RDG.
        </p>
        <p className="text-center text-caption text-muted-foreground">
          © {new Date().getFullYear()} inkludly. Alle Rechte vorbehalten.
        </p>
      </div>
    </div>
  </footer>
);

export default Footer;
