import AppShell from "@/components/AppShell";
import { useState } from "react";
import { ChevronDown, ChevronUp, Download, Mail } from "lucide-react";

const Datenschutz = () => {
  const [expanded, setExpanded] = useState<string | null>(null);

  const toggleSection = (id: string) => {
    setExpanded(expanded === id ? null : id);
  };

  const sections = [
    {
      id: "1-verantwortlicher",
      title: "1. Verantwortlicher",
      content: (
        <div className="space-y-2 text-sm text-slate-700">
          <p className="font-semibold text-foreground">inkludly UG (haftungsbeschränkt)</p>
          <div className="space-y-0.5 text-muted-foreground">
            {/* TODO: Vollständige Anschrift + HRB-Nummer + ggf. Telefonnummer ergänzen sobald UG-Eintragung erfolgt */}
            <p>Geschäftsführer: Alex Radowski</p>
            <p>Adresse: Wird nachgepflegt, Solingen, NRW</p>
            <p>Handelsregister: Wird nachgepflegt (Eintragung läuft)</p>
          </div>
          <div className="pt-2 border-t border-slate-200">
            <p className="font-medium text-foreground mb-1">Datenschutz-Kontakt:</p>
            <div className="flex flex-col gap-1 text-sm">
              <a href="mailto:datenschutz@inkludly.de" className="text-emerald-600 hover:underline flex items-center gap-2">
                <Mail className="w-4 h-4" />
                datenschutz@inkludly.de
              </a>
              <p className="text-muted-foreground">Telefon: [Telefonnummer]</p>
              <p className="text-muted-foreground">Bearbeitungszeit: 30 Tage (DSGVO Standard)</p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "2-erhebung",
      title: "2. Erhebung personenbezogener Daten",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Wir erheben Daten bei Registrierung, Profilerstellung und Nutzung der Plattform:
          </p>
          <div>
            <p className="font-semibold text-foreground mb-2">Stammdaten (immer erforderlich):</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-sm">
              <li>✓ Name, E-Mail, Telefon</li>
              <li>✓ Wohnort (PLZ, Stadt)</li>
              <li>✓ Passwort (gehashed, nicht einsehbar)</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-2">Kinddaten & Profil:</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-sm">
              <li>✓ Name, Geburtsdatum, Foto (optional)</li>
              <li>✓ Diagnosen, Pflegegrad, Beeinträchtigungen</li>
              <li>✓ Medizinische Informationen (Allergien, Medikation)</li>
              <li>✓ Betreuungshinweise & Notfallpläne</li>
            </ul>
          </div>
        </div>
      ),
    },
    {
      id: "3-art9",
      title: "3. Besondere Kategorien (Art. 9 DSGVO)",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="font-semibold text-amber-900 mb-1">⚠️ Gesundheitsdaten sind besonders geschützt</p>
            <p className="text-amber-800 text-xs">
              Diese Daten brauchen Ihre <strong>explizite Einwilligung</strong> gemäß Art. 9 Abs. 2 lit. a DSGVO.
            </p>
          </div>

          <p className="text-muted-foreground">
            Folgende Felder werden als besonders schützenswert behandelt und clientseitig verschlüsselt:
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
            <li>🔒 Diagnosen & Förderbedarfe</li>
            <li>🔒 Pflegegrad und Beeinträchtigungsgrad</li>
            <li>🔒 Krankenkasse und Versicherungsnummer</li>
            <li>🔒 Besondere Betreuungshinweise (Notizen)</li>
            <li>🔒 Medizinische Daten (Epilepsie, Diabetes, Allergien)</li>
            <li>🔒 Notfallpläne und Medikationsdaten</li>
          </ul>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-2">
            <p className="font-semibold text-emerald-900 mb-1">✅ Ihre Einwilligung</p>
            <p className="text-emerald-800 text-xs">
              Beim Anlegen Ihres Profils werden Sie gefragt: "Darf inkludly diese Gesundheitsdaten speichern?" 
              Sie können diese Einwilligung jederzeit widerrufen.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "4-verschlüsselung",
      title: "4. AES-256-GCM Verschlüsselung",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <div className="bg-blue-50 border border-sky-200 rounded-lg p-3">
            <p className="font-semibold text-sky-900 mb-2">🔐 Wie funktioniert die Verschlüsselung?</p>
            <ol className="space-y-1 text-sky-800 text-xs ml-3 list-decimal">
              <li><strong>Im Browser:</strong> Sie geben Ihre Diagnose ein → wird sofort verschlüsselt</li>
              <li><strong>Transport:</strong> Nur die verschlüsselte Version verlässt Ihr Gerät</li>
              <li><strong>Speichern:</strong> Datenbank speichert <code className="bg-sky-900/10 px-1 py-0.5 rounded">enc:v1:AgE2nM...</code></li>
              <li><strong>Abruf:</strong> Nur Sie können es mit Ihrem persönlichen Schlüssel entschlüsseln</li>
            </ol>
          </div>

          <p className="text-muted-foreground">
            Alle sensiblen Daten werden vor der Speicherung mit dem Standard <strong>AES-256-GCM</strong> 
            (Advanced Encryption Standard, 256-Bit-Schlüssel, Galois/Counter Mode) clientseitig verschlüsselt:
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground text-sm">
            <li>Die Verschlüsselung erfolgt direkt auf Ihrem Gerät, bevor die Daten unseren Server erreichen.</li>
            <li>Der Schlüssel wird aus Ihrer Benutzer-ID abgeleitet und ist nur für Sie zugänglich.</li>
            <li>Selbst bei einem hypothetischen Datenbankzugriff durch Dritte bleiben die Daten unlesbar.</li>
            <li>Verschlüsselte Werte sind am Präfix <code className="text-xs bg-muted px-1 py-0.5 rounded">enc:</code> erkennbar.</li>
          </ul>

          <div className="bg-slate-100 rounded p-2 mt-2">
            <p className="text-slate-700 text-xs">
              <strong>Automatische Migration:</strong> Bestehende Altdaten werden beim nächsten Login 
              automatisch neu verschlüsselt – Sie müssen nichts tun.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "5-speicherdauer",
      title: "5. Wie lange speichern wir Daten?",
      content: (
        <div className="space-y-2 text-sm text-slate-700">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-300">
                <th className="text-left py-1 font-semibold text-foreground">Datentyp</th>
                <th className="text-left py-1 font-semibold text-foreground">Dauer</th>
              </tr>
            </thead>
            <tbody className="space-y-1">
              <tr className="border-b border-slate-200">
                <td className="py-1 text-muted-foreground">Gesundheitsdaten (Diagnosen, Pflegegrad)</td>
                <td className="py-1 text-muted-foreground">10 Jahre nach letztem Kontakt</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1 text-muted-foreground">Rechnungen & Zahlungen</td>
                <td className="py-1 text-muted-foreground">10 Jahre (Steuerpflicht)</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1 text-muted-foreground">Support-Tickets</td>
                <td className="py-1 text-muted-foreground">3 Jahre</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1 text-muted-foreground">Nachrichten</td>
                <td className="py-1 text-muted-foreground">Solange Beziehung + 2 Jahre</td>
              </tr>
              <tr>
                <td className="py-1 text-muted-foreground">Website-Logs</td>
                <td className="py-1 text-muted-foreground">30 Tage</td>
              </tr>
            </tbody>
          </table>

          <div className="bg-slate-100 rounded p-2 mt-2">
            <p className="text-slate-700 text-xs">
              <strong>Automatische Löschung:</strong> Nach 2 Jahren Inaktivität werden Ihre Daten 
              automatisch gelöscht – Sie müssen nichts tun.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "6-rechte",
      title: "6. Ihre Rechte (Art. 15-22 DSGVO)",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <div className="space-y-2">
            <div>
              <p className="font-semibold text-foreground">📥 Auskunftsrecht (Art. 15)</p>
              <p className="text-muted-foreground text-xs">Sie können alle Ihre Daten exportieren – als CSV/JSON zum Download.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">✏️ Berichtigungsrecht (Art. 16)</p>
              <p className="text-muted-foreground text-xs">Fehlerhafte Daten können Sie selbst korrigieren.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">🗑️ Löschungsrecht (Art. 17 – „Recht auf Vergessen")</p>
              <p className="text-muted-foreground text-xs">
                Klick auf „Konto löschen" → 30 Tage Bedenkzeit → automatische Löschung. 
                Ausnahme: Zahlungshistorie (10 Jahre wegen Steuern).
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">🛑 Einschränkungsrecht (Art. 18)</p>
              <p className="text-muted-foreground text-xs">Ihre Daten werden nicht verarbeitet, während wir prüfen.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">📤 Datenübertragbarkeit (Art. 20)</p>
              <p className="text-muted-foreground text-xs">Ihre Daten in Standard-Format zu anderem Service exportieren.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">⏮️ Widerruf der Einwilligung (Art. 7)</p>
              <p className="text-muted-foreground text-xs">
                Einwilligung zu Gesundheitsdaten jederzeit widerrufen. 
                Ihre Daten werden dann nicht mehr mit Sitter geteilt.
              </p>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-3">
            <p className="font-semibold text-emerald-900 mb-1">📧 So machen Sie eine Anfrage:</p>
            <p className="text-emerald-800 text-xs">
              Schreiben Sie an <a href="mailto:datenschutz@inkludly.de" className="underline">datenschutz@inkludly.de</a>
            </p>
            <p className="text-emerald-800 text-xs mt-2">
              <strong>Antwort innerhalb von 30 Tagen (DSGVO-Frist).</strong>
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "7-sicherheit",
      title: "7. Sicherheitsmaßnahmen (Art. 32 DSGVO)",
      content: (
        <div className="space-y-2 text-sm text-slate-700">
          <ul className="space-y-1 ml-3">
            <li>✅ <strong>AES-256-GCM Verschlüsselung</strong> für sensible Daten (clientseitig)</li>
            <li>✅ <strong>TLS 1.3+</strong> für alle Verbindungen (Transport-Verschlüsselung)</li>
            <li>✅ <strong>Row-Level Security (RLS)</strong> – jeder sieht nur eigene Daten</li>
            <li>✅ <strong>Zugriffsprotokollierung</strong> – Wer, wann, was auf Gesundheitsdaten zugegriffen hat</li>
            <li>✅ <strong>Automatische Backups</strong> mit Verschlüsselung</li>
            <li>✅ <strong>Passwort-Hashing</strong> mit bcrypt (nicht umkehrbar)</li>
            <li>✅ <strong>Session-Timeout</strong> nach 30 Minuten Inaktivität</li>
            <li>✅ <strong>Penetrationstesting</strong> (geplant vor Live-Start)</li>
          </ul>
        </div>
      ),
    },
    {
      id: "8-subprozessoren",
      title: "8. Partner & Dienstleister",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Diese Unternehmen verarbeiten Ihre Daten im Auftrag von inkludly:
          </p>

          <div className="space-y-2 text-xs">
            <div className="border-l-4 border-emerald-500 pl-3">
              <p className="font-semibold text-foreground">Supabase (Datenbank, Irland)</p>
              <p className="text-muted-foreground">Speichert alle Ihre Daten mit Verschlüsselung & Backups</p>
              <p className="text-slate-500">✅ DPA unterzeichnet</p>
            </div>
            <div className="border-l-4 border-sky-500 pl-3">
              <p className="font-semibold text-foreground">Stripe (Zahlungen, USA)</p>
              <p className="text-muted-foreground">Verarbeitet Zahlungen – erhält NUR Transaktions-ID & Rechnungsadresse</p>
              <p className="text-slate-500">✅ DPA vorhanden | SCCs eingerichtet</p>
              <p className="text-slate-500">Grundlage der Übermittlung: EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO)</p>
            </div>
            <div className="border-l-4 border-violet-500 pl-3">
              <p className="font-semibold text-foreground">SendGrid/Email (E-Mail, USA)</p>
              <p className="text-muted-foreground">Sendet Buchungsbestätigungen – erhält NUR Name & E-Mail, KEINE Gesundheitsdaten</p>
              <p className="text-slate-500">✅ DPA vorhanden</p>
              <p className="text-slate-500">Grundlage der Übermittlung: EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO)</p>
            </div>
          </div>

          <div className="bg-slate-100 rounded p-2 mt-2">
            <p className="text-slate-700 text-xs">
              <strong>Nicht genutzt:</strong> Google Analytics, Facebook Pixel, andere Tracking-Tools. 
              Wir respektieren Ihre Privatsphäre.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "9-notfallplan",
      title: "9. Notfallpläne bei Epilepsie & Diabetes Typ 1",
      content: (
        <div className="space-y-2 text-sm text-slate-700">
          <div className="bg-rose-50 border border-rose-200 rounded-lg p-3">
            <p className="font-semibold text-rose-900 mb-2">⚠️ Diese Daten sind lebensrettend</p>
            <p className="text-rose-800 text-xs mb-2">
              Falls Ihr Kind an Epilepsie oder Diabetes Typ 1 leidet, 
              <strong> muss ein schriftlicher Notfallplan vorliegen</strong>.
            </p>
            <p className="text-rose-800 text-xs">
              <strong>Ohne diesen Plan:</strong> Wir können keine Buchung bestätigen. 
              Das ist zum Schutz Ihres Kindes.
            </p>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-2">
            <p className="font-semibold text-emerald-900 mb-1">✅ So funktioniert's</p>
            <ol className="text-emerald-800 text-xs ml-3 list-decimal space-y-0.5">
              <li>Sie laden den Notfallplan als PDF hoch</li>
              <li>Wir speichern ihn verschlüsselt</li>
              <li>Nur authentifizierte Sitter sehen ihn (nach Ihrer Freigabe)</li>
              <li>Die Sitter erhalten eine Kopie vor jeder Betreuung</li>
            </ol>
          </div>
        </div>
      ),
    },
    {
      id: "9b-signaturen",
      title: "9b. Digitale Signaturen & Abrechnungs-PDFs",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Für Verhinderungspflege- und Sitter-Abrechnungen erfassen wir digitale Signaturen
            (Eltern und Sitter:in) und erzeugen daraus PDFs für die Pflegekasse.
          </p>

          <div>
            <p className="font-semibold text-foreground mb-1">Was wird gespeichert</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-xs list-disc">
              <li>Signatur als PNG (in <code>profiles_private.signature_data</code> bzw. pro Buchung in <code>bookings.sitter_signature_confirmed_at</code>)</li>
              <li>Audit-Eintrag mit User-ID, Zeitstempel, IP-Adresse, User-Agent, App-Version</li>
              <li>SHA-256-Hash jedes erzeugten PDFs (Manipulations­schutz)</li>
              <li>Bestätigungs-Log (<code>confirmation_logs</code>) mit Klartextname und Pfad zur archivierten PDF</li>
            </ul>
          </div>

          <div>
            <p className="font-semibold text-foreground mb-1">Rechtsgrundlage</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-xs list-disc">
              <li>Art. 6 Abs. 1 lit. b DSGVO — Vertragserfüllung (Abrechnung mit Pflegekasse)</li>
              <li>Art. 6 Abs. 1 lit. c DSGVO — rechtliche Verpflichtung nach §39 SGB XI</li>
              <li>Art. 9 Abs. 2 lit. h DSGVO — Gesundheitsdaten zur Sozial­leistungs­erbringung</li>
              <li>§126b BGB — Textform mit eindeutiger Zuordnung zum Erklärenden</li>
            </ul>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
            <p className="font-semibold text-emerald-900 mb-1">✅ Pflegekassen-Abrechnung (§39 SGB XI)</p>
            <p className="text-emerald-800 text-xs">
              Die digitale Bestätigung mit Audit-Trail und PDF-Hash ist hier rechtsgültig.
              Pflegekassen akzeptieren elektronische Unterschriften, sofern sie eindeutig
              zuzuordnen, mit Zeitstempel versehen und im Original abrufbar sind — alle vier
              Bedingungen erfüllen wir.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
            <p className="font-semibold text-amber-900 mb-1">⚠ DRV-Rentenantrag V0060</p>
            <p className="text-amber-900 text-xs">
              Für die Anerkennung von Pflege­zeiten als Renten­beiträge verlangt die Deutsche
              Renten­versicherung nach §126a BGB eine <strong>handschriftliche</strong> Unterschrift
              auf dem ausgedruckten Formular — oder eine qualifizierte elektronische Signatur
              (QES) über das DRV-Online-Portal mit ELSTER bzw. AusweisApp. Unsere App-interne
              digitale Bestätigung allein reicht hier nicht.
            </p>
          </div>

          <div>
            <p className="font-semibold text-foreground mb-1">Sicherheit (Art. 32 DSGVO)</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-xs list-disc">
              <li>Verschlüsselung at-rest: AES-256 in Lovable Cloud (PostgreSQL)</li>
              <li>Transport: HTTPS / TLS 1.3</li>
              <li>Zugriffs­kontrolle: Row-Level-Security — nur du siehst deine Signatur</li>
              <li>Audit-Logs sind <em>append-only</em> (RLS verbietet UPDATE/DELETE)</li>
            </ul>
          </div>

          <div>
            <p className="font-semibold text-foreground mb-1">Empfänger</p>
            <p className="text-muted-foreground text-xs">
              Signierte Abrechnungs-PDFs werden von dir als Versicherte:r an die zuständige
              Pflegekasse übermittelt. inkludly leitet die Daten nicht eigenständig weiter.
            </p>
          </div>

          <div>
            <p className="font-semibold text-foreground mb-1">Speicherdauer</p>
            <p className="text-muted-foreground text-xs">
              10 Jahre ab Erstellung (steuer- und sozial­rechtliche Aufbewahrungs­frist).
              Danach werden Signatur und Audit-Eintrag gelöscht oder pseudonymisiert.
              Solange Abrechnungen noch laufen, besteht kein Recht auf vorzeitige Löschung
              (Art. 17 Abs. 3 lit. b DSGVO).
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
            Du kannst jederzeit Auskunft (Art. 15) oder — nach Ablauf der Aufbewahrungsfrist
            — Löschung (Art. 17) verlangen: <a href="mailto:datenschutz@inkludly.de" className="text-emerald-600 underline">datenschutz@inkludly.de</a>
          </div>
        </div>
      ),
    },
    {
      id: "10-beschwerde",
      title: "10. Beschwerde bei der Datenschutzbehörde",
      content: (
        <div className="space-y-2 text-sm text-slate-700">
          <p className="text-muted-foreground mb-2">
            Wenn Sie mit unserem Datenschutz nicht zufrieden sind, können Sie sich an die Behörde wenden:
          </p>

          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
            <p className="font-semibold text-foreground mb-1">
              🏢 Landesbeauftragte für Datenschutz & Informationsfreiheit (LDI NRW)
            </p>
            <div className="text-xs text-muted-foreground space-y-0.5">
              <p>Kavalleriestraße 8-10, 40213 Düsseldorf</p>
              <p>📞 +49 (0)211 38424-0</p>
              <a href="mailto:poststelle@ldi.nrw.de" className="text-emerald-600 hover:underline">
                📧 poststelle@ldi.nrw.de
              </a>
              <a href="https://www.ldi.nrw.de" className="text-emerald-600 hover:underline block">
                🌐 www.ldi.nrw.de
              </a>
            </div>
          </div>

          <p className="text-muted-foreground text-xs">
            Die Beschwerde ist kostenlos. Sie müssen uns nicht vor der Beschwerde kontaktieren.
          </p>
        </div>
      ),
    },
    {
      id: "11-kontakt",
      title: "11. Fragen? Kontaktieren Sie uns.",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3">
            <p className="font-semibold text-emerald-900 mb-2">📧 Datenschutz-Kontakt</p>
            <a
              href="mailto:datenschutz@inkludly.de"
              className="text-emerald-600 hover:underline flex items-center gap-2 text-sm"
            >
              <Mail className="w-4 h-4" />
              datenschutz@inkludly.de
            </a>
            <p className="text-emerald-800 text-xs mt-2">
              Bearbeitungszeit: 30 Tage (DSGVO Standard), meist schneller.
            </p>
          </div>

          <div className="space-y-1">
            <p className="font-semibold text-foreground">Betreffzeile-Beispiel:</p>
            <p className="text-muted-foreground text-xs italic">
              "Datenschutz-Anfrage: Ich möchte meine Daten exportieren"
            </p>
          </div>

          <div className="bg-slate-100 rounded p-2 mt-2">
            <p className="text-slate-700 text-xs">
              <strong>Sicherheitsmeldung:</strong> Falls wir einen Datenschutzverstoß entdecken, 
              informieren wir Sie per E-Mail innerhalb von 72 Stunden.
            </p>
          </div>
        </div>
      ),
    },
  ];

  return (
    <AppShell backTo="/" title="Datenschutz & Ihre Rechte">
      <div className="px-4 pt-4 pb-20 max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6 pb-4 border-b border-slate-200">
          <h1 className="text-2xl font-black text-foreground mb-1">Datenschutzerklärung</h1>
          <p className="text-sm text-muted-foreground">inkludly – Transparent über Ihre Daten</p>
          <p className="text-xs text-slate-500 mt-2">Stand: Mai 2026 | Gültig ab: [EINFÜGUNGSDATUM]</p>
        </div>

        {/* Intro Alert */}
        <div className="bg-blue-50 border border-sky-200 rounded-xl p-4 mb-6">
          <p className="text-sm text-sky-900 mb-2">
            <strong>Willkommen.</strong> Diese Seite erklärt, wie wir Ihre Daten schützen – speziell Ihre sensiblen Gesundheitsdaten.
          </p>
          <p className="text-xs text-sky-800">
            Sie haben starke Rechte nach der Datenschutz-Grundverordnung (DSGVO). Wir nehmen das ernst.
          </p>
        </div>

        {/* Sections */}
        <div className="space-y-2">
          {sections.map((section) => (
            <div
              key={section.id}
              className="border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
            >
              <button
                onClick={() => toggleSection(section.id)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
              >
                <span className="font-semibold text-foreground text-sm">{section.title}</span>
                {expanded === section.id ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {expanded === section.id && (
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200">
                  {section.content}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-8 pt-6 border-t border-slate-200 space-y-3">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <p className="text-sm font-semibold text-emerald-900 mb-2">Weitere Fragen?</p>
            <a
              href="mailto:datenschutz@inkludly.de"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors text-sm font-medium"
            >
              <Mail className="w-4 h-4" />
              Schreib uns
            </a>
          </div>

          <div className="text-center text-xs text-muted-foreground pt-2">
            <p>inkludly · www.inkludly.de</p>
            <p className="mt-1">
              <a href="/" className="hover:underline">Zurück zur Startseite</a>
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
};

export default Datenschutz;