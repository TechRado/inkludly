import AppShell from "@/components/AppShell";

const AGB = () => (
  <AppShell backTo="/" title="AGB">
    <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
      <section className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">1. Geltungsbereich</h2>
          <p>Diese AGB gelten für die Nutzung der Plattform inkludly. Betreiber ist Alexander Radowski, Gartenstraße 11, 40724 Hilden (siehe <a href="/impressum" className="text-primary hover:underline">Impressum</a>).</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">2. Leistungsbeschreibung</h2>
          <p>inkludly ist ein Vermittlungsportal für Familien mit Kindern mit Behinderung und Betreuungspersonen. inkludly vermittelt nur und ist nicht Arbeitgeber. Die Betreuung vereinbaren Familie und Betreuungsperson direkt miteinander.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">3. Registrierung</h2>
          <p>Die Registrierung ist kostenlos. Wahrheitsgemäße Angaben sind Pflicht.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">4. Haftungsausschluss</h2>
          <p>inkludly übernimmt keine Haftung für die Betreuungsqualität oder die Richtigkeit der Nutzerangaben.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">5. Entgelte</h2>
          <p>Die Nutzung von inkludly ist für Familien und Betreuungspersonen kostenlos. Die Vergütung der Betreuung vereinbaren Familie und Betreuungsperson direkt miteinander.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">6. Datenschutz</h2>
          <p>Es gelten die Bestimmungen unserer <a href="/datenschutz" className="text-primary hover:underline">Datenschutzerklärung</a>.</p>
        </div>
        <p className="text-xs">Stand: Dezember 2026</p>
      </section>
    </div>
  </AppShell>
);

export default AGB;
