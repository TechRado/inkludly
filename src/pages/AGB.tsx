import AppShell from "@/components/AppShell";

const AGB = () => (
  <AppShell backTo="/" title="AGB">
    <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
      <h1 className="mb-4 font-display text-h2 text-foreground">AGB</h1>
      <section className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">1. Geltungsbereich</h2>
          <p>Diese AGB gelten für die Nutzung der Plattform inkludly.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">2. Leistungsbeschreibung</h2>
          <p>inkludly ist ein Vermittlungsportal für Familien mit Kindern mit Behinderung und qualifizierte Betreuungsfachkräfte.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">3. Registrierung</h2>
          <p>Registrierung ohne Grundgebühr. Wahrheitsgemäße Angaben sind Pflicht.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">4. Haftungsausschluss</h2>
          <p>inkludly übernimmt keine Haftung für die Betreuungsqualität oder die Richtigkeit der Nutzerangaben.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">5. Entgelte</h2>
          <p>Service-Gebühr: 2,50 € pro Betreuungsstunde. Alle Preise werden transparent angezeigt.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">6. Datenschutz</h2>
          <p>Es gelten die Bestimmungen unserer <a href="/datenschutz" className="text-primary hover:underline">Datenschutzerklärung</a>.</p>
        </div>
        <p className="text-xs">Stand: April 2026</p>
      </section>
    </div>
  </AppShell>
);

export default AGB;
