import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const Impressum = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="pt-24 pb-16">
      <div className="container mx-auto px-4 max-w-3xl">
        <h1 className="font-heading text-3xl font-bold text-foreground mb-8">Impressum</h1>

        <section className="space-y-6 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">Angaben gemäß § 5 TMG</h2>
            <p>[Vorname Nachname / Firmenname]</p>
            <p>[Straße Hausnummer]</p>
            <p>[PLZ Ort]</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">Kontakt</h2>
            <p>E-Mail: info@spezialsitter.de</p>
            <p>Telefon: [Telefonnummer]</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">Handelsregister</h2>
            <p>Registergericht: [Amtsgericht]</p>
            <p>Registernummer: [HRB-Nummer]</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">Umsatzsteuer-ID</h2>
            <p>Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG:</p>
            <p>[USt-IdNr.]</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">Verantwortlich für den Inhalt nach § 55 Abs. 2 RStV</h2>
            <p>[Vorname Nachname]</p>
            <p>[Adresse]</p>
          </div>

          <div>
            <h2 className="font-heading text-xl font-semibold text-foreground mb-2">Streitschlichtung</h2>
            <p>
              Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung (OS) bereit:{" "}
              <a href="https://ec.europa.eu/consumers/odr/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                https://ec.europa.eu/consumers/odr/
              </a>
            </p>
            <p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
          </div>
        </section>
      </div>
    </main>
    <Footer />
  </div>
);

export default Impressum;
