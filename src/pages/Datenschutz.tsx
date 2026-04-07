import AppShell from "@/components/AppShell";

const Datenschutz = () => (
  <AppShell backTo="/" title="Datenschutz">
    <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
      <section className="space-y-6 text-sm text-muted-foreground leading-relaxed">
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">1. Verantwortlicher</h2>
          <p>[Vorname Nachname / Firmenname]</p>
          <p>E-Mail: info@inkludly.de</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">2. Erhebung personenbezogener Daten</h2>
          <p>Wir erheben Daten bei Registrierung, Profilerstellung und Nutzung der Plattform: Name, E-Mail, Wohnort, Profilinformationen, Dokumente, Nachrichten.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">3. Besondere Kategorien (Art. 9 DSGVO)</h2>
          <p>Gesundheitsdaten werden nur mit ausdrücklicher Einwilligung verarbeitet und verschlüsselt gespeichert.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">4. Ihre Rechte</h2>
          <p>Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch, Widerruf.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">5. Datensicherheit</h2>
          <p>TLS/SSL-Verschlüsselung. Row-Level-Security für nutzerspezifische Daten.</p>
        </div>
        <p className="text-xs">Stand: April 2026</p>
      </section>
    </div>
  </AppShell>
);

export default Datenschutz;
