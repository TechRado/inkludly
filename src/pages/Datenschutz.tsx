import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Datenschutz = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="pt-24 pb-16">
      <div className="container mx-auto px-4 max-w-3xl">
        <h1 className="font-heading text-3xl font-bold text-foreground mb-8">Datenschutzerklärung</h1>

        <section className="space-y-8 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">1. Verantwortlicher</h2>
            <p>Verantwortlich für die Datenverarbeitung auf dieser Website ist:</p>
            <p>[Vorname Nachname / Firmenname]</p>
            <p>[Adresse]</p>
            <p>E-Mail: info@spezialsitter.de</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">2. Erhebung und Speicherung personenbezogener Daten</h2>
            <p>
              Wir erheben personenbezogene Daten, wenn Sie sich auf unserer Plattform registrieren, ein Profil erstellen oder unsere Dienste nutzen. Dies umfasst insbesondere:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Name, E-Mail-Adresse, Wohnort</li>
              <li>Profilinformationen (Qualifikationen, Erfahrung, Bio)</li>
              <li>Hochgeladene Dokumente (Nachweise, Zertifikate)</li>
              <li>Nachrichten zwischen Nutzern</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">3. Verarbeitung besonderer Kategorien personenbezogener Daten (Art. 9 DSGVO)</h2>
            <p>
              Im Rahmen der Kinderbetreuung können besondere Kategorien personenbezogener Daten verarbeitet werden, insbesondere <strong>Gesundheitsdaten</strong> (z. B. Diagnosen, Förderbedarfe, medizinische Informationen).
            </p>
            <p className="mt-2">
              Die Verarbeitung dieser Daten erfolgt ausschließlich auf Grundlage Ihrer <strong>ausdrücklichen Einwilligung (Art. 9 Abs. 2 lit. a DSGVO)</strong>. Sie können Ihre Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen.
            </p>
            <p className="mt-2">
              Gesundheitsdaten werden verschlüsselt übertragen und gespeichert. Der Zugriff ist streng auf die berechtigten Nutzer (Eltern und die jeweils kontaktierte Fachkraft) beschränkt.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">4. Zweck der Datenverarbeitung</h2>
            <ul className="list-disc pl-6 space-y-1">
              <li>Bereitstellung und Betrieb der Plattform</li>
              <li>Vermittlung zwischen Eltern und Betreuungsfachkräften</li>
              <li>Verifikation von Qualifikationsnachweisen</li>
              <li>Kommunikation zwischen Nutzern</li>
              <li>Berechnung des Trust-Scores</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">5. Rechtsgrundlage</h2>
            <p>Die Verarbeitung erfolgt auf Grundlage von:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Art. 6 Abs. 1 lit. b DSGVO</strong> – Vertragserfüllung (Nutzung der Plattform)</li>
              <li><strong>Art. 6 Abs. 1 lit. a DSGVO</strong> – Einwilligung (z. B. Newsletter)</li>
              <li><strong>Art. 9 Abs. 2 lit. a DSGVO</strong> – Ausdrückliche Einwilligung (Gesundheitsdaten)</li>
              <li><strong>Art. 6 Abs. 1 lit. f DSGVO</strong> – Berechtigtes Interesse (Sicherheit, Betrugsprävention)</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">6. Cookies</h2>
            <p>
              Wir verwenden technisch notwendige Cookies für die Authentifizierung und Sitzungsverwaltung. Diese sind für den Betrieb der Plattform erforderlich und können nicht deaktiviert werden.
            </p>
            <p className="mt-2">
              Analyse- oder Marketing-Cookies werden derzeit nicht eingesetzt.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">7. Datenweitergabe</h2>
            <p>
              Eine Weitergabe Ihrer Daten an Dritte erfolgt nur, soweit dies zur Vertragserfüllung erforderlich ist oder Sie ausdrücklich eingewilligt haben. Wir nutzen folgende Dienstleister:
            </p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li>Hosting und Datenbank: Cloud-Infrastruktur mit Servern in der EU</li>
              <li>Zahlungsabwicklung: Stripe (bei Premium-Features)</li>
            </ul>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">8. Ihre Rechte</h2>
            <p>Sie haben das Recht auf:</p>
            <ul className="list-disc pl-6 mt-2 space-y-1">
              <li><strong>Auskunft</strong> über Ihre gespeicherten Daten (Art. 15 DSGVO)</li>
              <li><strong>Berichtigung</strong> unrichtiger Daten (Art. 16 DSGVO)</li>
              <li><strong>Löschung</strong> Ihrer Daten (Art. 17 DSGVO)</li>
              <li><strong>Einschränkung</strong> der Verarbeitung (Art. 18 DSGVO)</li>
              <li><strong>Datenübertragbarkeit</strong> (Art. 20 DSGVO)</li>
              <li><strong>Widerspruch</strong> gegen die Verarbeitung (Art. 21 DSGVO)</li>
              <li><strong>Widerruf</strong> erteilter Einwilligungen (Art. 7 Abs. 3 DSGVO)</li>
            </ul>
            <p className="mt-2">
              Sie haben zudem das Recht, sich bei einer Aufsichtsbehörde zu beschweren.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">9. Datensicherheit</h2>
            <p>
              Wir setzen technische und organisatorische Maßnahmen ein, um Ihre Daten gegen Manipulation, Verlust und unbefugten Zugriff zu schützen. Die Datenübertragung erfolgt verschlüsselt (TLS/SSL). Row-Level-Security stellt sicher, dass Nutzer nur auf ihre eigenen Daten zugreifen können.
            </p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">10. Aktualität</h2>
            <p>Stand: April 2026</p>
          </div>
        </section>
      </div>
    </main>
    <Footer />
  </div>
);

export default Datenschutz;
