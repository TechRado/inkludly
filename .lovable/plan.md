## Ziel
Drei abgestimmte Änderungen, damit unsere digitalen Signaturen rechtlich sauber dokumentiert, technisch abgesichert und für Nutzer:innen klar abgegrenzt sind (Pflegekasse §39 SGB XI ✓ vs. DRV V0060 ✗).

---

### 1. Datenschutzerklärung erweitern (`src/pages/Datenschutz.tsx`)

Neuen Abschnitt **„Digitale Signaturen & Abrechnungs-PDFs"** ergänzen mit:

- **Was wird gespeichert:** Signatur (PNG, base64) in `profiles_private.signature_data` / `bookings.sitter_signature_confirmed_at`; Audit-Log-Eintrag (User-ID, Zeitstempel, IP, User-Agent, App-Version, PDF-Hash).
- **Zweck & Rechtsgrundlage:** Art. 6 Abs. 1 lit. b + c DSGVO (Vertragserfüllung + rechtliche Verpflichtung §39 SGB XI), Art. 9 Abs. 2 lit. h für Gesundheitsdaten.
- **Empfänger:** Pflegekasse als Empfänger der signierten PDFs.
- **Speicherdauer:** 10 Jahre (steuer-/sozialrechtliche Aufbewahrung), danach Löschung/Pseudonymisierung.
- **Sicherheit:** AES-256 at-rest (Lovable Cloud), TLS 1.3 in-transit, RLS, immutable Audit-Logs, SHA-256-Hash jedes PDFs.
- **Hinweis Grenze:** Für DRV-Rentenantrag V0060 ist eine **handschriftliche** Unterschrift bzw. QES via DRV-Online-Portal/ELSTER zwingend — die in der App generierte digitale Bestätigung reicht dort nicht.
- **Betroffenenrechte:** Auskunft (Art. 15), Löschung nach Ablauf Aufbewahrungsfrist (Art. 17), Widerspruch (Art. 21).

---

### 2. PDF-Hash im Audit-Log (`src/lib/auditLog.ts` + Generatoren)

- `auditLog.ts`: kleine Helper-Funktion `sha256Hex(blob: Blob): Promise<string>` via `crypto.subtle.digest("SHA-256", …)`.
- An den drei PDF-Erzeugungsstellen jeweils direkt nach Blob-Erstellung Hash bilden und via `logAccess("export", "billing_pdf", targetId, { pdfHash, pdfBytes, filename })` protokollieren:
  - `src/lib/generateVerhinderungspflegeAntrag.ts` (bzw. Aufrufer `AntragVerhinderungspflege.tsx` — dort liegt schon der Upload-Pfad)
  - `src/lib/generateSitterBillingPdf.ts` (Aufrufer in `BookingManager.tsx` / `BillingStepper.tsx`)
  - `src/lib/fillV0060.ts` (Aufrufer `PensionApplicationView.tsx`)
- Hash zusätzlich in `confirmation_logs.metadata` wäre ideal — Spalte fehlt jedoch; daher nur `audit_logs.metadata.pdfHash` (kein Schema-Change).

---

### 3. UI-Hinweis Signatur-Gültigkeit

Kleiner einheitlicher Hinweisbaustein, eingebunden überall wo signiert wird:

- Neue Komponente `src/components/SignatureLegalHint.tsx` (Card im `info`-Token, Lock-Icon):
  > „Deine digitale Bestätigung ist für Pflegekassen-Abrechnungen nach §39 SGB XI rechtsgültig (gespeichert mit Zeitstempel, IP & SHA-256-Hash). Für den DRV-Rentenantrag V0060 ist zusätzlich eine **handschriftliche Unterschrift** auf dem ausgedruckten Formular bzw. eine Signatur über das DRV-Online-Portal nötig."
- Eingebunden in:
  - `src/components/SignaturePad.tsx` (unter Canvas)
  - `src/components/billing/BillingStepper.tsx` (Signatur-Schritt)
  - `src/pages/PensionApplicationView.tsx` (im Erfolgs-Overlay neben „Online einreichen")

---

### Out of scope
- Neue DB-Spalten / Migrationen (alles passt in vorhandene `audit_logs.metadata` jsonb).
- Schriftliche TK-Bestätigung & Anwalts-Konsultation — sind organisatorische Schritte des Users.
- Automatischer Lösch-Job nach 10 Jahren (separates späteres Ticket).

### Technische Details
- `crypto.subtle.digest` ist im Browser verfügbar; Hash als hex-String in `metadata.pdfHash`.
- `logAccess` ist best-effort (try/catch intern) → kein Blocking des User-Flows.
- Bestehende `confirmation_logs`-Inserts bleiben unverändert.
