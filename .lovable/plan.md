

## Plan: Digitale Unterschriften — Erfassen, Speichern & Automatisch ins PDF

### Uebersicht
Eltern und Sitter koennen jeweils eine digitale Unterschrift (Canvas-Zeichnung) in ihrem Profil hinterlegen. Beim Abschliessen eines Einsatzes muss der Sitter seine Unterschrift bestaetigen (Zustimmung). Die gespeicherten Unterschriften werden automatisch in den Leistungsnachweis-PDF eingefuegt.

### 1. Datenbank-Aenderungen

**Neue Spalte in `profiles`:**
```sql
ALTER TABLE profiles ADD COLUMN signature_data text;
```
Speichert die Unterschrift als Base64-PNG (Data-URL aus Canvas `toDataURL()`).

**Neue Spalte in `bookings`:**
```sql
ALTER TABLE bookings ADD COLUMN sitter_signature_confirmed_at timestamptz;
```
Dokumentiert, wann der Sitter beim Abschliessen des Einsatzes seine Unterschrift bestaetigt hat.

### 2. Neue Komponente: `SignaturePad.tsx`

- Canvas-basiertes Unterschriftenfeld (Touch + Mouse)
- Buttons: "Loeschen" und "Speichern"
- Props: `onSave(base64: string)`, `initialValue?: string`
- Kompakte Groesse (~300x150px), abgerundeter Rahmen im Slate-Design
- Nutzt native Canvas API (kein externes Package noetig)

### 3. Eltern-Profil (`ElternProfile.tsx`)

- Neue Sektion "Digitale Unterschrift" mit dem SignaturePad
- Beim Speichern: `supabase.from("profiles").update({ signature_data })` 
- Vorhandene Unterschrift wird als Vorschau-Bild angezeigt mit "Aendern"-Button

### 4. Sitter-Profil (`SitterProfile.tsx`)

- Gleiche Sektion "Digitale Unterschrift" mit SignaturePad
- Speicherung identisch ueber `profiles.signature_data`

### 5. Einsatz abschliessen (`BookingManager.tsx`)

- Beim Klick auf "Einsatz abschliessen":
  - Dialog oeffnen mit Vorschau der gespeicherten Sitter-Unterschrift
  - Checkbox: "Ich bestaetige, dass dieser Einsatz wie angegeben stattgefunden hat"
  - Falls keine Unterschrift hinterlegt: SignaturePad direkt im Dialog anzeigen, Unterschrift wird gespeichert + Einsatz abgeschlossen
  - Bei Bestaetigung: `sitter_signature_confirmed_at = now()` wird im Booking gesetzt
  - Ohne Bestaetigung kein Abschluss moeglich

### 6. PDF-Export (`BillingAssistant.tsx`)

- Eltern-Unterschrift: `profile.signature_data` laden (bereits vorhanden)
- Sitter-Unterschriften: Fuer jeden ausgewaehlten Booking den zugehoerigen Sitter-Profil `signature_data` laden
- In den Unterschriften-Boxen des PDF:
  - Links: Sitter-Unterschrift(en) als Bild einfuegen via `doc.addImage(base64, ...)`
  - Rechts: Eltern-Unterschrift als Bild einfuegen
  - Darunter jeweils aktuelles Datum
- Falls keine Unterschrift vorhanden: Box bleibt leer mit Hinweistext "Keine digitale Unterschrift hinterlegt"

### Technische Details

- Canvas `toDataURL("image/png")` erzeugt Base64-String (~5-15KB)
- `jsPDF.addImage()` akzeptiert Base64 direkt
- SignaturePad nutzt `mousedown/mousemove/mouseup` + `touchstart/touchmove/touchend`
- RLS: `profiles.signature_data` ist durch bestehende Policies geschuetzt (eigenes Profil update, public read fuer PDF-Zugriff)

### Dateien
- `src/components/SignaturePad.tsx` — Neue Komponente
- `src/pages/ElternProfile.tsx` — Unterschriften-Sektion
- `src/pages/SitterProfile.tsx` — Unterschriften-Sektion
- `src/components/BookingManager.tsx` — Bestaetigungs-Dialog mit Unterschrift
- `src/pages/BillingAssistant.tsx` — Unterschriften ins PDF einfuegen

### DB-Migration
- `profiles` + Spalte `signature_data text`
- `bookings` + Spalte `sitter_signature_confirmed_at timestamptz`

