import AppShell from "@/components/AppShell";
import { useState } from "react";
import { ChevronDown, ChevronUp, Mail } from "lucide-react";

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
          <p className="font-semibold text-foreground">Alexander Radowski</p>
          <div className="space-y-0.5 text-muted-foreground">
            {/* Betreiber ist Alex als Privatperson, eine UG ist nicht gegründet. Nach einer Gründung hier und im Impressum anpassen. */}
            <p>Betreiber von inkludly</p>
            <p>Gartenstraße 11, 40724 Hilden</p>
          </div>
          <div className="pt-2 border-t border-slate-200">
            <p className="font-medium text-foreground mb-1">Datenschutz-Kontakt:</p>
            <div className="flex flex-col gap-1 text-sm">
              <a href="mailto:datenschutz@inkludly.de" className="text-emerald-600 hover:underline flex items-center gap-2">
                <Mail className="w-4 h-4" />
                datenschutz@inkludly.de
              </a>
              <p className="text-muted-foreground">Telefon: 01726 857260</p>
              <p className="text-muted-foreground">Bearbeitungszeit: innerhalb eines Monats (Art. 12 DSGVO)</p>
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
              <li>✓ Name, E-Mail</li>
              <li>✓ Wohnort (PLZ, Stadt), bei Eltern optional Straße und Hausnummer</li>
              <li>✓ Passwort (gehashed, nicht einsehbar)</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-2">Kinddaten & Profil:</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-sm">
              <li>✓ Vorname, Geburtsjahr, Avatar (optional)</li>
              <li>✓ Diagnosen, Förderbedarfe, Pflegegrad, Kommunikationsform</li>
              <li>✓ Tierhaarallergie, Rauchempfindlichkeit, Sprachen</li>
              <li>✓ Krankenkasse, Versicherungsnummer, Betreuungshinweise (Notizen)</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-2">Betreuungspersonen (Sitter):</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-sm">
              <li>✓ Profilangaben: Erfahrung, Qualifikationen (Selbstangabe), Sprachen, Umkreis, Stundensatz, Haustiere, Raucher</li>
              <li>✓ Hochgeladene Nachweise und der Vermerk zur Einsicht ins Führungszeugnis</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-foreground mb-2">Bei der Nutzung (alle):</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-sm">
              <li>✓ Nachrichten, Anfragen und Buchungen</li>
              <li>✓ Bewertungen und Feedback</li>
              <li>✓ Aufrufe von Sitter-Profilen: Zeitpunkt und, falls eingeloggt, Ihre Nutzer-ID, sonst eine zufällige Geräte-ID (im Browser gespeichert). Die Betreuungsperson sieht ihre Aufrufe.</li>
              <li>✓ Budget-Check (optional): Pflegegrad, geplante Leistungen, Arbeitszeit unter 30 Stunden</li>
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
            Folgende Angaben zu Ihrem Kind sind Gesundheitsdaten:
          </p>
          <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
            <li>Diagnosen, Förderbedarfe und Pflegegrad</li>
            <li>Krankenkasse und Versicherungsnummer</li>
            <li>Besondere Betreuungshinweise (Notizen)</li>
          </ul>
          <p className="text-muted-foreground">
            Krankenkasse, Versicherungsnummer und Notizen werden zusätzlich verschlüsselt gespeichert
            (siehe Abschnitt 4). Diagnosen, Förderbedarfe und Pflegegrad werden derzeit nicht zusätzlich
            verschlüsselt. Sie sind durch Zugriffsregeln in der Datenbank geschützt: Sehen können sie nur
            Sie selbst und die Administratoren von inkludly. Betreuungspersonen erhalten über inkludly
            keinen Zugriff darauf.
          </p>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-2">
            <p className="font-semibold text-emerald-900 mb-1">✅ Ihre Einwilligung</p>
            <p className="text-emerald-800 text-xs">
              Bevor Sie ein Kind anlegen, bitten wir Sie um Ihre ausdrückliche Einwilligung
              (Dialog „Einwilligung Gesundheitsdaten“). Sie können sie jederzeit auf der Seite Ihres Kindes widerrufen.
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "4-verschlüsselung",
      title: "4. Verschlüsselung",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Alle Verbindungen zwischen Ihrem Gerät und inkludly sind per TLS verschlüsselt.
          </p>
          <p className="text-muted-foreground">
            Krankenkasse, Versicherungsnummer und Notizen zu Ihrem Kind werden zusätzlich auf unserem
            Server mit AES-256-GCM verschlüsselt, bevor sie gespeichert werden. Der Schlüssel liegt
            nur auf dem Server und nicht im Browser. In der Datenbank stehen diese Werte nur
            verschlüsselt (erkennbar am Präfix <code className="text-xs bg-muted px-1 py-0.5 rounded">enc:</code>).
          </p>
          <p className="text-muted-foreground">
            Andere Angaben, auch Diagnosen und Pflegegrad, werden nicht zusätzlich verschlüsselt.
            Wir arbeiten daran, diesen Schutz zu erweitern, und passen diese Erklärung dann an.
          </p>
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
                <td className="py-1 text-muted-foreground">Bis Sie sie löschen, die Einwilligung widerrufen oder Ihr Konto gelöscht wird</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1 text-muted-foreground">Hochgeladenes Führungszeugnis (Datei)</td>
                <td className="py-1 text-muted-foreground">Bis zur Einsicht, höchstens 7 Tage nach dem Hochladen. Danach automatische Löschung. Nach der Einsicht bleibt nur der Vermerk (Einsichtsdatum, „gültig bis“, wer eingesehen hat).</td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="py-1 text-muted-foreground">Vermerk zur Einsicht ins Führungszeugnis</td>
                <td className="py-1 text-muted-foreground">Spätestens 6 Monate nach der letzten Tätigkeit über inkludly (letzte abgeschlossene Buchung oder letzter Login). Ohne Tätigkeit 6 Monate ab Einsicht. Danach automatische Löschung, auch im Protokoll (angelehnt an § 72a Abs. 5 SGB VIII).</td>
              </tr>
              <tr>
                <td className="py-1 text-muted-foreground">Nachrichten, Buchungen, Feedback, Bestätigungen, Protokolle</td>
                <td className="py-1 text-muted-foreground">Derzeit keine automatische Löschung. Auf Anfrage löschen wir sie, soweit keine Aufbewahrungspflicht besteht.</td>
              </tr>
            </tbody>
          </table>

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
              <p className="text-muted-foreground text-xs">Schreiben Sie an datenschutz@inkludly.de. Sie erhalten eine Kopie Ihrer gespeicherten Daten.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">✏️ Berichtigungsrecht (Art. 16)</p>
              <p className="text-muted-foreground text-xs">Fehlerhafte Daten können Sie selbst korrigieren.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">🗑️ Löschungsrecht (Art. 17 – „Recht auf Vergessen")</p>
              <p className="text-muted-foreground text-xs">
                Schreiben Sie an datenschutz@inkludly.de. Wir löschen Ihr Konto, Ihr Profil und die Daten
                Ihrer Kinder. Nachrichten, Buchungen, Bestätigungs- und Protokolleinträge sowie hochgeladene
                Dateien werden derzeit nicht automatisch mitgelöscht. Auf Anfrage löschen wir auch diese,
                soweit keine Aufbewahrungspflicht besteht. Wird das Konto einer Betreuungsperson gelöscht, werden
                ihre Buchungen, Bewertungen und Nachweis-Einträge mitgelöscht. inkludly wickelt keine Zahlungen ab.
              </p>
            </div>
            <div>
              <p className="font-semibold text-foreground">🛑 Einschränkungsrecht (Art. 18)</p>
              <p className="text-muted-foreground text-xs">Sie können verlangen, dass wir die Verarbeitung Ihrer Daten einschränken.</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">📤 Datenübertragbarkeit (Art. 20)</p>
              <p className="text-muted-foreground text-xs">Auf Anfrage erhalten Sie Ihre Daten in einem gängigen maschinenlesbaren Format (z. B. JSON).</p>
            </div>
            <div>
              <p className="font-semibold text-foreground">⏮️ Widerruf der Einwilligung (Art. 7)</p>
              <p className="text-muted-foreground text-xs">
                Sie können Ihre Einwilligung jederzeit auf der Seite Ihres Kindes widerrufen. Beim Widerruf für ein Kind löschen wir
                Krankenkasse, Versicherungsnummer, Notizen, Diagnosen, Förderbedarfe und Pflegegrad dieses Kindes.
              </p>
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-3">
            <p className="font-semibold text-emerald-900 mb-1">📧 So machen Sie eine Anfrage:</p>
            <p className="text-emerald-800 text-xs">
              Schreiben Sie an <a href="mailto:datenschutz@inkludly.de" className="underline">datenschutz@inkludly.de</a>
            </p>
            <p className="text-emerald-800 text-xs mt-2">
              <strong>Antwort innerhalb eines Monats (Art. 12 DSGVO).</strong>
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
            <li>✅ <strong>TLS</strong> für alle Verbindungen (Transport-Verschlüsselung)</li>
            <li>✅ <strong>AES-256-GCM</strong> für Krankenkasse, Versicherungsnummer und Notizen (serverseitig)</li>
            <li>✅ <strong>Row-Level Security (RLS)</strong>: Zugriffsregeln in der Datenbank, jeder sieht nur, was er sehen darf</li>
            <li>✅ <strong>Protokoll für Admin-Aktionen</strong>, zum Beispiel beim Löschen von Konten</li>
            <li>✅ <strong>Passwörter</strong> werden nur als Hash gespeichert (nicht umkehrbar)</li>
            <li>✅ <strong>Führungszeugnis:</strong> Nach der Einsicht speichern wir Einsichtsdatum, „gültig bis“ und wer eingesehen hat, und löschen die hochgeladene Datei. Bis zur Einsicht liegt sie in einem geschützten Speicher, höchstens 7 Tage. Danach wird sie automatisch gelöscht.</li>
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
              <p className="font-semibold text-foreground">Lovable (Hosting und Datenbank über Lovable Cloud auf Basis von Supabase)</p>
              <p className="text-muted-foreground">Betreibt die Website und speichert Ihre Daten</p>
            </div>
            <div className="border-l-4 border-violet-500 pl-3">
              <p className="font-semibold text-foreground">E-Mail-Versand über Lovable</p>
              <p className="text-muted-foreground">Sendet Anmelde-Mails (Bestätigung, Passwort, E-Mail-Änderung). Erhält Ihre E-Mail-Adresse, keine Gesundheitsdaten.</p>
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
      id: "8a-ki",
      title: "8a. KI-Prüfung (Lovable AI Gateway)",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Erweiterte Führungszeugnisse werden nicht an das Lovable AI Gateway übermittelt.
            Sie bleiben in der manuellen Prüfung.
          </p>
          <p className="text-muted-foreground">
            Die automatische KI-Vorprüfung anderer Nachweise ist ausgeschaltet. Hochgeladene
            Nachweise werden derzeit nicht an das Lovable AI Gateway übermittelt und nur von
            Menschen geprüft. Schalten wir eine KI-Prüfung wieder ein, passen wir diese Erklärung
            vorher an und fragen nach Ihrer Einwilligung.
          </p>
        </div>
      ),
    },
    {
      id: "9-notfallplan",
      title: "9. Notfallpläne bei Epilepsie & Diabetes Typ 1",
      content: (
        <div className="space-y-2 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Bei Epilepsie, Diabetes Typ 1, Anaphylaxie oder Beatmung braucht es einen schriftlichen
            Notfallplan. Bitte geben Sie ihn der Betreuungsperson direkt und besprechen Sie ihn vor
            dem ersten Einsatz.
          </p>
          <p className="text-muted-foreground">
            inkludly speichert keine Notfallpläne und prüft sie nicht.
          </p>
        </div>
      ),
    },
    {
      id: "9b-signaturen",
      title: "9b. Digitale Unterschrift und Bestätigung",
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p className="text-muted-foreground">
            Wenn Sie in der App eine Unterschrift speichern oder eine Erklärung bestätigen,
            speichern wir die unten genannten Angaben. Die Unterschrift bleibt in Ihrem Konto.
            inkludly übermittelt sie nicht an eine Pflegekasse.
          </p>

          <div>
            <p className="font-semibold text-foreground mb-1">Was wird gespeichert</p>
            <ul className="space-y-1 ml-3 text-muted-foreground text-xs list-disc">
              <li>Unterschriftsbild (PNG) in <code>profiles_private.signature_data</code></li>
              <li>
                Audit-Eintrag in <code>audit_logs</code>, geschrieben über <code>log_audit_event</code>:
                Nutzer-ID, Zeitpunkt, Aktion und Bezug. In den Metadaten stehen die App-Version
                und der User-Agent. Die IP-Adresse wird bei diesem Speichervorgang nicht mitgeschrieben.
              </li>
              <li>
                Aus früheren Versionen der App können Bestätigungen in <code>confirmation_logs</code>
                gespeichert sein (Name, Art der Bestätigung, Zeitpunkt, App-Version, PDF-Pfad). Die
                IP-Adressen darin löschen wir. Neue Einträge entstehen nicht mehr.
              </li>
            </ul>
            <p className="text-muted-foreground text-xs mt-2">
              Dieselben Angaben nennt der Hinweis an der Unterschrift: Unterschriftsbild sowie im
              Protokoll Zeitpunkt, App-Version und Browser-Kennung (User-Agent). Eine IP-Adresse wird
              nicht erfasst.
            </p>
          </div>

          <div>
            <p className="font-semibold text-foreground mb-1">Rechtsgrundlage</p>
            <p className="text-muted-foreground text-xs">
              Die Speicherung erfolgt zur Durchführung der Nutzung und zum Nachweis,
              dass die Bestätigung abgegeben wurde (Art. 6 Abs. 1 lit. b und lit. f DSGVO).
            </p>
          </div>

          <div>
            <p className="font-semibold text-foreground mb-1">Speicherdauer</p>
            <p className="text-muted-foreground text-xs">
              Derzeit keine automatische Löschung. Auf Anfrage löschen wir diese Einträge, soweit keine Aufbewahrungspflicht besteht.
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-700">
            Auskunft zu diesen Angaben: <a href="mailto:datenschutz@inkludly.de" className="text-emerald-600 underline">datenschutz@inkludly.de</a>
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
              Bearbeitungszeit: innerhalb eines Monats (Art. 12 DSGVO), meist schneller.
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
              <strong>Sicherheitsmeldung:</strong> Falls eine Datenpanne ein hohes Risiko für Sie bedeutet,
              informieren wir Sie unverzüglich.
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
          <h1 className="text-2xl font-bold text-foreground mb-1">Datenschutzerklärung</h1>
          <p className="text-sm text-muted-foreground">inkludly – Transparent über Ihre Daten</p>
          <p className="text-xs text-slate-500 mt-2">Stand: Dezember 2026</p>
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
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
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