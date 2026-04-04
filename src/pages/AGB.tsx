import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const AGB = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="pt-24 pb-16">
      <div className="container mx-auto px-4 max-w-3xl">
        <h1 className="font-heading text-3xl font-bold text-foreground mb-8">Allgemeine Geschäftsbedingungen (AGB)</h1>

        <section className="space-y-8 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">1. Geltungsbereich</h2>
            <p>
              Diese AGB gelten für die Nutzung der Plattform SpezialSitter (nachfolgend „Plattform"). Mit der Registrierung erkennen Sie diese AGB an.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">2. Leistungsbeschreibung</h2>
            <p>
              SpezialSitter ist ein <strong>Vermittlungsportal</strong>, das Eltern von Kindern mit besonderen Bedürfnissen mit qualifizierten Betreuungsfachkräften zusammenbringt. Die Plattform stellt lediglich die technische Infrastruktur zur Kontaktaufnahme und Buchung bereit.
            </p>
            <p className="mt-2">
              <strong>SpezialSitter ist kein Arbeitgeber, kein Betreuungsdienst und kein Vermittlungsagentur.</strong> Die Betreuungsvereinbarung wird ausschließlich zwischen Eltern und Fachkraft geschlossen.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">3. Registrierung und Nutzerkonten</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Die Registrierung ist für Eltern und Fachkräfte ohne Grundgebühr möglich.</li>
              <li>Nutzer müssen wahrheitsgemäße Angaben machen.</li>
              <li>Fachkräfte sind verpflichtet, gültige Qualifikationsnachweise hochzuladen.</li>
              <li>Jeder Nutzer ist für die Sicherheit seines Kontos verantwortlich.</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">4. Pflichten der Fachkräfte</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Fachkräfte garantieren die Richtigkeit ihrer Qualifikationen und Erfahrungsangaben.</li>
              <li>Fachkräfte sind selbständig verantwortlich für Steuern, Versicherungen und die Einhaltung geltender Gesetze.</li>
              <li>Die Verantwortung für die Betreuung liegt ausschließlich bei der Fachkraft.</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">5. Pflichten der Eltern</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Eltern sind verpflichtet, relevante Informationen über die Bedürfnisse ihres Kindes wahrheitsgemäß anzugeben.</li>
              <li>Die Auswahl und Beaufsichtigung der Fachkraft obliegt den Eltern.</li>
              <li>Die Vergütung der Fachkraft wird direkt zwischen Eltern und Fachkraft vereinbart.</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">6. Haftungsausschluss</h2>
            <p>
              SpezialSitter übernimmt <strong>keine Haftung</strong> für:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Die Qualität der Betreuungsleistung</li>
              <li>Schäden, die aus der Betreuung entstehen</li>
              <li>Die Richtigkeit der von Nutzern gemachten Angaben</li>
              <li>Streitigkeiten zwischen Eltern und Fachkräften</li>
            </ul>
            <p className="mt-2">
              Der Trust-Score und die Dokumentenvalidierung sind Hilfsmittel zur Orientierung, jedoch keine Garantie für die Eignung einer Fachkraft.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">7. Entgelte und Service-Gebühr</h2>
            <p>
              Die Registrierung und das Durchsuchen von Profilen ist ohne Grundgebühr möglich. Bei jeder gebuchten Betreuungsstunde fällt eine Service-Gebühr von 2,50 € pro Stunde an, die den Abrechnungs-Service (Kassen-Dokumente, PDF-Export) abdeckt.
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Service-Gebühr: 2,50 € pro Betreuungsstunde</li>
              <li>Top-Sitter Hervorhebung in den Suchergebnissen (optional)</li>
              <li>Erweiterte Validierungsdienste (optional)</li>
            </ul>
            <p className="mt-2">Alle Preise werden vor Abschluss transparent angezeigt. Die Zahlung erfolgt über Stripe.</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">8. Kündigung</h2>
            <p>
              Nutzer können ihr Konto jederzeit löschen. SpezialSitter behält sich das Recht vor, Nutzerkonten bei Verstößen gegen diese AGB zu sperren oder zu löschen.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">9. Datenschutz</h2>
            <p>
              Es gelten die Bestimmungen unserer{" "}
              <a href="/datenschutz" className="text-primary hover:underline">Datenschutzerklärung</a>.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">10. Schlussbestimmungen</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Es gilt deutsches Recht.</li>
              <li>Sollten einzelne Bestimmungen unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.</li>
              <li>SpezialSitter behält sich vor, diese AGB jederzeit zu ändern. Nutzer werden über Änderungen informiert.</li>
            </ul>
          </div>

          <div>
            <p className="text-sm">Stand: April 2026</p>
          </div>
        </section>
      </div>
    </main>
    <Footer />
  </div>
);

export default AGB;
