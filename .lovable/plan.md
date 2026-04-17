

## Plan: Abrechnungs-Workflow mit Signature Injection

### Discovery — was bereits existiert

- **Signaturen**: liegen als **Base64 in `profiles.signature_data`** (NICHT in Storage, NICHT als URL). Beide Rollen (Eltern & Sitter) nutzen dieselbe Spalte. Das Sitter-Signatur-Feld ist `bookings.sitter_signature_confirmed_at` für Timestamps, die eigentliche Signatur kommt aus dem Sitter-Profil.
- **Datenmodell für Einsätze**: KEINE `care_logs`-Tabelle. Stattdessen zwei Quellen:
  - `bookings` (App-Einsätze, mit `actual_start`/`actual_end`, `status='completed'`)
  - `manual_trackings` (manuell erfasste Einsätze, `status='confirmed'`)
- **Abrechnung-Status**: `billing_history` existiert bereits (mit `pdf_file_path`, `total_amount`, `booking_count`, `period_start/end`, `health_insurance`, `child_id`, `parent_id`).
- **Verhinderungspflege-PDF-Generator** existiert (`src/lib/generateVerhinderungspflegeAntrag.ts`) und unterstützt bereits eine Signatur. Aktuell wird er aber pro Antrag aufgerufen, nicht pro Sitter mit Mehrfach-Einsätzen.
- **Storage-Bucket** `billing-pdfs` (private) existiert bereits.
- **BudgetActionCenter** = der Component-Name den der User meint = unsere `BillingAssistant.tsx` Seite (`/abrechnung`).

### Anpassung an die Realität

| User-Annahme | Realität → Anpassung |
|---|---|
| `care_logs`-Tabelle | Wir nutzen **`bookings` + `manual_trackings`** als unified "Einsätze"-Liste pro Sitter |
| Signatur als URL in Storage | Signatur als **Base64 in `profiles.signature_data`** (bereits implementiert) |
| `submitted`-Flag auf care_logs | Wir tracken via **neuer Join-Tabelle** `billing_submissions` welche bookings/trackings in welcher `billing_history` enthalten sind → so verschwinden sie aus der "offen"-Liste |
| Sitter-Dropdown | Aus distinct sitters in `bookings` + `manual_trackings` des aktuellen Eltern-Users |

### Architektur

```text
/abrechnung (BillingAssistant.tsx)
└── Section "Abrechnung erstellen" (NEU, oberhalb von "Anträge & Formulare")
    └── Button "Neue Abrechnung erstellen" → öffnet Dialog
        └── CreateBillingDialog (NEU)
            ├── Step 1: Kind-Auswahl (wenn mehrere)
            ├── Step 2: Sitter-Dropdown (alle Sitter mit offenen Einsätzen)
            ├── Step 3: Einsätze-Liste mit Checkboxes
            │           (bookings + manual_trackings, gefiltert auf gewählten Sitter,
            │            ohne bereits eingereichte)
            ├── Step 4: Übersicht + Hinweistext zu Signaturen
            └── Step 5: PDF generieren → in billing-pdfs hochladen
                       → billing_history Eintrag anlegen
                       → billing_submissions Einträge anlegen
                       → in "Eingereichte Anträge"-Liste anzeigen
```

### Datenbank-Änderung (1 Migration)

Neue Tabelle `billing_submissions` als many-to-many Mapping zwischen `billing_history` und den Einsätzen:

```sql
CREATE TABLE public.billing_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_history_id uuid NOT NULL REFERENCES billing_history(id) ON DELETE CASCADE,
  source_type text NOT NULL CHECK (source_type IN ('booking', 'manual_tracking')),
  source_id uuid NOT NULL,
  sitter_profile_id uuid NOT NULL,
  hours numeric NOT NULL,
  amount numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(source_type, source_id)  -- verhindert Doppel-Einreichung
);

ALTER TABLE public.billing_submissions ENABLE ROW LEVEL SECURITY;

-- RLS: Eltern sehen/erstellen nur eigene (über billing_history join)
CREATE POLICY "Parents view own submissions" ON billing_submissions FOR SELECT
  USING (billing_history_id IN (SELECT id FROM billing_history WHERE parent_id = auth.uid()));
CREATE POLICY "Parents create own submissions" ON billing_submissions FOR INSERT
  WITH CHECK (billing_history_id IN (SELECT id FROM billing_history WHERE parent_id = auth.uid()));
```

### Neue/angepasste Dateien

| Datei | Änderung |
|---|---|
| `src/components/CreateBillingDialog.tsx` | **NEU** — Multi-Step Dialog (Kind → Sitter → Einsätze → Confirm → Generate) |
| `src/components/SubmittedBillingsList.tsx` | **NEU** — Liste "Eingereichte Anträge" mit "Sitter · Monat · Betrag · Datum" + Re-Download |
| `src/lib/generateSitterBillingPdf.ts` | **NEU** — Sitter-spezifisches Verhinderungspflege-PDF: bündelt mehrere Einsätze eines Sitters, fügt **beide Signaturen** (Eltern + Sitter) automatisch ein |
| `src/pages/BillingAssistant.tsx` | + neue Sektion **"Abrechnung erstellen & einreichen"** mit Button → Dialog + `<SubmittedBillingsList />` |
| `supabase/migrations/...` | Neue Tabelle `billing_submissions` + RLS |

### PDF-Logik (`generateSitterBillingPdf.ts`)

1. Input: `{ child, parent, sitter, sitterProfile, entries[], periodStart, periodEnd, healthInsurance, parentSignature, sitterSignature }`
2. Aufbau analog `generateVerhinderungspflegeAntrag.ts`:
   - Kopf: Krankenkasse, Versicherter, Kind, §39 SGB XI
   - Tabelle aller Einsätze (Datum · Start · Ende · Std · €)
   - Summe Stunden · Summe Betrag · IBAN
   - **Zwei Signatur-Felder am Ende**:
     - Eltern: `pdf.addImage(parentSignature, ...)` über "Unterschrift Pflegeperson"
     - Sitter: `pdf.addImage(sitterSignature, ...)` über "Unterschrift Ersatzpflegeperson, [Sitter-Name]"
   - Wenn eine Signatur fehlt: leere Linie + Hinweis im Dialog vor Generierung

### "Einreichen"-Flow (Klick auf "PDF generieren & einreichen")

1. PDF generieren (jsPDF Blob)
2. Upload in `billing-pdfs/{parent_id}/{billing_id}.pdf`
3. INSERT in `billing_history` (parent_id, child_id, total_amount = sum(amount), booking_count = entries.length, period_start/end, health_insurance, pdf_file_path)
4. INSERT alle ausgewählten Einsätze in `billing_submissions` (mit billing_history_id, source_type, source_id, hours, amount, sitter_profile_id)
5. Dialog schließen → Toast "✅ Antrag bereit für Versand" → Liste refresht
6. In Step 3 (Einsätze-Liste) werden zukünftig alle in `billing_submissions` enthaltenen IDs **ausgefiltert** → keine Doppel-Abrechnung möglich

### UI-Texte (deutsch, exakt wie gewünscht)

- Sektions-Titel: **"Abrechnung erstellen & einreichen"**
- Button: **"Neue Abrechnung erstellen"**
- Hinweistext (Step 4, vor Generierung):
  > **Kein Drucker nötig!** Wir setzen deine hinterlegte Unterschrift und die von **{sitterName}** automatisch ein. Dein fertiger Antrag ist bereit für den E-Mail-Versand an die Kasse.
- Warnung wenn Signatur fehlt: "⚠ Es fehlt noch die Unterschrift von {Name}. [Jetzt im Profil hinterlegen]"
- Liste: **"Eingereichte Anträge"** · jede Zeile: `{Sitter-Name} · {Monat YYYY} · {Betrag €} · Generiert am {DD.MM.YYYY}` + Download-Button

### Was unverändert bleibt

- Bestehende `BillingAssistant`-Funktionen (Budget-Status, Stunden-Log, ManualTrackingsList, alte Verhinderungspflege/Renten-Antrag-Buttons, Email-Flow)
- Verschlüsselungslogik
- SitterView
- Eltern-Profil (Signatur-Section bleibt wie sie ist)

