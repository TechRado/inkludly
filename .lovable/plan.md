# inkludly – Übergabe-Liste für kommende Coding-Sessions (Claude Code)

Nach Priorität sortiert. Jeder Punkt enthält Status und konkrete nächste Schritte.

## 1. Offen & dringend (Blocker)

- **Migration `ends_next_day` ausführen**
  Status: Spalte fehlt in der Live-DB; die SQL-Datei `supabase/migrations/20260914082700_…sql` existiert nicht im Projekt.
  Nächster Schritt: SQL-Inhalt vom User erhalten, dann als neue Migration ausführen. Prüfen, welche Buchungs-/Kalender-Logik Übernacht-Buchungen (`ends_next_day`) braucht.

- **E-Mail-Versand für `notify.inkludly.de` fertigstellen**
  Status: Domain hängt auf "pending DNS verification". Custom Auth-Emails wurden deaktiviert, es läuft der Default-Versand. Dadurch sind transaktionale App-Emails deaktiviert.
  Nächste Schritte:
  1. DNS-Einträge beim Registrar setzen:
     - TXT `_lovable-email.inkludly.de` = `lovable_email_verify=74dd8fd63fb34dd710b3174eb01ce0a0dab0659a4a9ebc83812640b6678d7f55`
     - NS `notify.inkludly.de` = `ns3.lovable.cloud`
     - NS `notify.inkludly.de` = `ns4.lovable.cloud`
  2. Verifizierung abwarten, Status prüfen.
  3. Custom Emails reaktivieren und `auth-email-hook` (bereits deployed) + Recovery-Template testen.

- **Passwort-Reset End-to-End verifizieren**
  Status: `src/pages/PasswortZuruecksetzen.tsx` wurde erweitert (PKCE `code`, `token_hash`, query/hash `type`, Loading-State). Reset-Anfragen liefern HTTP 200, aber User berichtete "Mail kommt nicht an".
  Nächster Schritt: Mit Test-Account kompletten Flow durchspielen (Mail → Link → neues Passwort → Login). Ablauf nur mit dem jeweils neuesten Link, einmalig.

## 2. Stabilität & Sicherheit

- **Lazy-Chunk-Fehler (weißer Bildschirm) verifizieren**
  `src/lib/lazyWithRetry.ts` + Anpassung in `src/App.tsx` eingebaut. Nach nächstem Deploy prüfen, ob "Failed to fetch dynamically imported module" nicht mehr auftritt (Auto-Reload statt Blank Screen).

- **Restliche Security-Scan-Findings sichten**
  Bisher behoben: Beta-Invites-Policy, Profiles-Leak (sichere RPCs `get_my_profile`, `get_sitter_billing_info`, `log_audit_event`). Nächster Schritt: Scan erneut laufen lassen, offene Findings priorisieren.

- **RLS-/Grants-Regressionstest**
  Nach den Profiles-Einschränkungen prüfen: ElternProfile, SitterProfile, Admin-Views und Matching laden weiterhin alle benötigten Felder.

## 3. Matching-Engine (Kernfeature)

- Ist-Zustand: Radius/Stadt + vollständige Skill-Abdeckung, harte Filter für Sprache, Haustier-Allergie, Raucher-Sensitivität. Scoring: 100/70/50/0–40.
- Vorschläge:
  1. **Severity/Gewichtung** der Diagnosen ins Scoring einbeziehen (Hierarchie liegt bereits vor: `DiagnosisSelector`, Eltern-Kategorien-Expansion im RPC).
  2. **Verfügbarkeit** (Sitter-Kalender vs. Betreuungsbedarf) als Faktor.
  3. **Trust-Score** als Sortier-/Gewichtungsfaktor.
  4. Matching-Ergebnisse im UI begründen ("Warum dieser Sitter?").

## 4. Beta-Launch

- **Beta-Codes End-to-End testen**: Admin-Code → Link `/auth?signup=1&code=…` → Vorausfüllung → Signup → Redemption (50er-Limit). Einzelner Playwright-Check lief bereits erfolgreich; kompletter Signup inkl. Code-Einlösung noch offen.
- **Beta-Onboarding** (Willkommens-Modal) mit echten Testern verifizieren.
- **Tester-Einladung**: Live-URL https://inkludly.de kommunizieren, Reset-/Signup-Flows müssen vorher stabil sein (siehe Punkt 1).

## 5. SEO / Auffindbarkeit

- Google Search Console: Verifizierung abschließen (Meta-Tag ist in `index.html`), Sitemap (`scripts/generate-sitemap.ts`) einreichen, Indexierungsstatus nach einigen Tagen prüfen.
- `robots.txt` erlaubt Crawling, Canonical ist gesetzt – nach Publish auf inkludly.de gegenprüfen.

## 6. Payments & Rechtliches

- **Stripe Connect Go-Live** prüfen (Test- vs. Live-Modus, Onboarding der Sitter, Auszahlungen).
- **Fair-Pay-Logik** (kein Abo) gegen Buchungsflow testen.
- **PDF-Export §39 SGB XI**: Tests ohne hinterlegte Unterschrift (Audit-Trail-Pfad) und mit Signatur; UI-Statusmeldungen sind eingebaut, echte PDFs an Pflegekasse-Format prüfen.
- Art.-9-DSGVO: Zugriffspfade auf Gesundheitsdaten nach den Profil-Einschränkungen erneut auditieren.

## 7. Nice-to-have / später

- Admin-Dashboard-Erweiterungen (Beta-Code-Statistik, User-Übersicht).
- Monitoring: Error-Tracking für Runtime-Errors (z. B. Sentry-Alternative) und AI-Gateway-Logs.
- Performance: Bild-Optimierung, Bundle-Splitting der großen Seiten.
- Barrierefreiheit-Audit (passend zum Produkt).
