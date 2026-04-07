import AppShell from "@/components/AppShell";

const Impressum = () => (
  <AppShell backTo="/" title="Impressum">
    <div className="px-4 pt-4 pb-6 max-w-lg mx-auto">
      <section className="space-y-5 text-sm text-muted-foreground leading-relaxed">
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">Angaben gemäß § 5 TMG</h2>
          <p>[Vorname Nachname / Firmenname]</p>
          <p>[Straße Hausnummer]</p>
          <p>[PLZ Ort]</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">Kontakt</h2>
          <p>E-Mail: info@inkludly.de</p>
          <p>Telefon: [Telefonnummer]</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">Handelsregister</h2>
          <p>Registergericht: [Amtsgericht]</p>
          <p>Registernummer: [HRB-Nummer]</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">Umsatzsteuer-ID</h2>
          <p>[USt-IdNr.]</p>
        </div>
        <div>
          <h2 className="font-heading text-base font-semibold text-foreground mb-1">Streitschlichtung</h2>
          <p>
            Online-Streitbeilegung:{" "}
            <a href="https://ec.europa.eu/consumers/odr/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              ec.europa.eu/consumers/odr/
            </a>
          </p>
        </div>
      </section>
    </div>
  </AppShell>
);

export default Impressum;
