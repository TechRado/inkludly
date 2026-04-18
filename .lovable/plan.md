

## Plan: Confirmation-Gate statt Signatur-Injektion

Ich ersetze die alte Bild-Signatur-Logik durch einen rechtssicheren **expliziten Bestätigungs-Flow** mit Audit-Trail, Datenbank-Log und Klartext-Footer auf jeder PDF-Seite.

### 1. Neue Tabelle `confirmation_logs` (Migration)

```sql
CREATE TABLE public.confirmation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  document_type text NOT NULL,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  app_version text NOT NULL DEFAULT 'unknown'
);
ALTER TABLE public.confirmation_logs ENABLE ROW LEVEL SECURITY;

-- INSERT: nur eigene Zeilen
CREATE POLICY "insert_own" ON public.confirmation_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
-- SELECT: eigene Zeilen + Admins
CREATE POLICY "select_own" ON public.confirmation_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id OR is_admin(auth.uid()));
-- KEINE UPDATE-/DELETE-Policy → nicht erlaubt für End-User
```

### 2. Neue Komponente `src/components/SubmitConfirmationModal.tsx`

Wiederverwendbare Modal-Komponente (basierend auf shadcn `Dialog`) mit Props:

```ts
type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  documentType: string;                            // z.B. "Verhinderungspflege-Antrag" | "V0060"
  onConfirmed: (log: { id: string; confirmedAt: string; fullName: string }) => Promise<void> | void;
};
```

Inhalt (alles deutsch, mobile-responsive, `onClick`-Handler — kein `<form>`):

- **Titel**: „Antrag bestätigen"
- **Legal-Text-Block** (grau hinterlegt, nicht editierbar): zitiert den User-Namen aus `useAuth().profile.full_name` und enthält den vorgegebenen Passus (Wahrheit/Vollständigkeit, Autorisierung, rechtliche Konsequenzen)
- **Pflicht-Checkbox** „Ich habe die obige Erklärung gelesen und stimme ausdrücklich zu."
- **Buttons**: „Abbrechen" (schließt) + „Antrag verbindlich absenden" (`disabled` bis Checkbox aktiv)
- **Hinweis** unter den Buttons (klein, grau): „Diese Bestätigung wird mit Zeitstempel gespeichert."

**Klick auf „Antrag verbindlich absenden":**
1. IP best-effort via `fetch("https://api.ipify.org?format=json")` (mit try/catch → null bei Fehler)
2. App-Version aus `import.meta.env.VITE_APP_VERSION ?? "1.0.0"`
3. `INSERT` in `confirmation_logs` → bei Erfolg `onConfirmed(log)`
4. Bei Fehler: Toast „Bestätigung konnte nicht gespeichert werden. Bitte versuche es erneut oder kontaktiere den Support." + `console.error` mit vollem Detail. **Kein PDF, kein Versand.**

### 3. Alte Signatur-Injektion entfernen

| Datei | Änderung |
|---|---|
| `src/lib/generateVerhinderungspflegeAntrag.ts` | `signatureDataUrl` aus Interface entfernen, `addImage(...)`-Block (Z. 183–193) löschen, neue Confirmation-Footer-Daten als Pflicht-Felder ergänzen |
| `src/lib/generatePensionApplication.ts` | Gleiches: `signatureDataUrl`-Embed löschen, Footer-Felder ergänzen |
| `src/lib/generateSitterBillingPdf.ts` | `parentSignature` / `sitterSignature` Embeds entfernen, durch Klartext-Footer ersetzen |
| `src/pages/AntragVerhinderungspflege.tsx` | `signatureDataUrl`-Übergabe weg, Modal vor `generateVerhinderungspflegeAntrag()` einschalten |
| `src/pages/PensionApplicationView.tsx` | Gleiches für V0060 |
| `src/components/CreateBillingDialog.tsx` | `parentSignature`/`sitterSignature`-Übergabe weg, Modal als zusätzlicher Schritt vor Generate (zusätzlich zum bestehenden 3-Checkboxen-Gate, welches bestehen bleibt) |

**SignaturePad bleibt erhalten** in `ElternProfile.tsx`, `SitterProfile.tsx`, `BillingAssistant.tsx` — User kann weiter speichern, wird aber nirgends mehr in PDFs injiziert. Im Profil ein Hinweis-Banner: „Hinweis: Deine Unterschrift wird nicht mehr automatisch in PDFs eingefügt. Anträge werden jetzt über eine explizite Bestätigung autorisiert."

### 4. Neuer Klartext-Footer auf JEDER PDF-Seite

Neuer gemeinsamer Helper `src/lib/pdfFooter.ts`:

```ts
export function drawConfirmationFooter(doc: jsPDF, opts: {
  fullName: string;
  confirmedAt: Date;
  logId: string;
  appName?: string;          // default "inkludly"
}) {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    // 4-zeiliger Footer am unteren Rand, hellgrau, 7pt
    // "Elektronisch autorisiert durch: <name>"
    // "Autorisierungszeitpunkt: DD.MM.YYYY HH:MM:SS UTC"
    // "Dokument-ID: <uuid>"
    // "Erstellt mit: inkludly – kein handschriftliches Dokument"
  }
}
```

- Wird **am Ende** jeder PDF-Generierung (`generateVerhinderungspflegeAntrag`, `generatePensionApplication`, `generateSitterBillingPdf`) aufgerufen → garantiert, dass alle Seiten (auch durch `addPage` später hinzugefügte) den Footer bekommen
- Für `pdf-lib` (Pension) zusätzliche kleine Variante mit `pages.forEach`
- Bestehender SpezialSitter/inkludly-Footer wird durch diesen ersetzt (kein Doppelfooter)

### 5. Flow-Verdrahtung in den 3 Aufrufstellen

```text
[Klick "Generieren"]
       │
       ▼
[Validierung wie bisher]
       │
       ▼
[SubmitConfirmationModal öffnen]
       │
       ▼  (Checkbox + Button)
[INSERT confirmation_logs] ──fail──> Toast + Abbruch
       │ ok (id, confirmedAt)
       ▼
[PDF-Generator mit { fullName, confirmedAt, logId } im Footer]
       │
       ▼
[Download / weitere Aktionen]
```

### Geänderte/neue Dateien

| Typ | Datei |
|---|---|
| neu | `supabase/migrations/<ts>_confirmation_logs.sql` |
| neu | `src/components/SubmitConfirmationModal.tsx` |
| neu | `src/lib/pdfFooter.ts` |
| edit | `src/lib/generateVerhinderungspflegeAntrag.ts` |
| edit | `src/lib/generatePensionApplication.ts` |
| edit | `src/lib/generateSitterBillingPdf.ts` |
| edit | `src/pages/AntragVerhinderungspflege.tsx` |
| edit | `src/pages/PensionApplicationView.tsx` |
| edit | `src/components/CreateBillingDialog.tsx` |
| edit | `src/pages/ElternProfile.tsx` (Info-Banner über SignaturePad) |

Kein Breaking Change für Tabelle `profiles.signature_data` — Spalte bleibt bestehen, wird nur nicht mehr als PDF-Quelle verwendet.

