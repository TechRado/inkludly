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
          <p>
            Gesundheitsbezogene Daten – insbesondere Diagnosen, Pflegegrad, Versicherungsdaten und
            Betreuungshinweise – fallen unter <strong>Art. 9 Abs. 1 DSGVO</strong> (besondere Kategorien
            personenbezogener Daten). Die Verarbeitung erfolgt ausschließlich auf Grundlage Ihrer
            <strong> ausdrücklichen Einwilligung</strong> gemäß Art. 9 Abs. 2 lit. a DSGVO.
          </p>
          <p className="mt-2">
            Folgende Felder werden als besonders schützenswert behandelt und clientseitig verschlüsselt,
            bevor sie in unserer Datenbank gespeichert werden:
          </p>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">
            <li>Diagnosen & Förderbedarfe</li>
            <li>Krankenkasse</li>
            <li>Versicherungsnummer</li>
            <li>Besondere Betreuungshinweise (Notizen)</li>
          </ul>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">4. AES-256-Verschlüsselung</h2>
          <p>
            Alle oben genannten sensiblen Daten werden vor der Speicherung mit dem
            Verschlüsselungsstandard <strong>AES-256-GCM</strong> (Advanced Encryption Standard, 256-Bit-Schlüssel,
            Galois/Counter Mode) clientseitig verschlüsselt. Das bedeutet:
          </p>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">
            <li>Die Verschlüsselung erfolgt direkt auf Ihrem Gerät, bevor die Daten unseren Server erreichen.</li>
            <li>Der Schlüssel wird aus Ihrer Benutzer-ID abgeleitet und ist nur für Sie zugänglich.</li>
            <li>Selbst bei einem hypothetischen Datenbankzugriff durch Dritte bleiben die Daten unlesbar.</li>
            <li>Verschlüsselte Werte sind am Präfix <code className="text-xs bg-muted px-1 py-0.5 rounded">enc:</code> erkennbar und werden beim Laden automatisch entschlüsselt.</li>
          </ul>
          <p className="mt-2">
            Bestehende, noch unverschlüsselte Altdaten werden beim nächsten Login automatisch nachverschlüsselt
            (Lazy Migration), ohne dass Sie aktiv werden müssen.
          </p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">5. Ihre Rechte</h2>
          <p>Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit, Widerspruch, Widerruf.</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">6. Weitere Datensicherheitsmaßnahmen</h2>
          <p>
            Zusätzlich zur clientseitigen Verschlüsselung setzen wir folgende Maßnahmen ein:
          </p>
          <ul className="list-disc pl-5 mt-1 space-y-0.5">
            <li>TLS/SSL-Verschlüsselung für alle Datenübertragungen</li>
            <li>Row-Level-Security (RLS) – jeder Nutzer sieht ausschließlich eigene Daten</li>
            <li>Zugriffsprotokollierung und regelmäßige Sicherheitsüberprüfungen</li>
          </ul>
        </div>
        <p className="text-xs">Stand: April 2026</p>
      </section>
    </div>
  </AppShell>
);

export default Datenschutz;
