## Ziel

Signatur-UX rechtlich wasserdicht und glasklar machen:
- **Pflegekasse §39 SGB XI**: digitale Bestätigung reicht (Pflicht, nicht optional)
- **DRV V0060 §126a BGB**: Handschrift oder eID-Portal nötig
- Eine gespeicherte Unterschrift wird automatisch in alle Pflegekassen-PDFs eingebettet (bereits implementiert).

## Was bereits da ist (nicht neu bauen)

- `SignaturePad.tsx` — Canvas-Zeichnung + speichern
- `SignatureLegalHint.tsx` — Compact/Full Hinweis Pflegekasse vs. DRV
- `profiles_private.signature_data` (verschlüsselt via edge function)
- `auditLog.ts` mit `logAccess()`
- PDF-Embedding in `generateSitterBillingPdf` + `generateVerhinderungspflegeAntrag`
- `CreateBillingDialog` blockt bei fehlender Sitter-Signatur und unbestätigten Einträgen

## Was fehlt / neu

### 1. `src/components/SignatureSection.tsx` (neu)
Zentrale Profil-Sektion mit klarer Zwei-Wege-Darstellung:
- **Header**: „Unterschrift erforderlich — zwei Wege"
- **Karte „Digital bestätigen (empfohlen)"** — grün, mit Vorteilen, Button öffnet `SignaturePadModal`. Wenn vorhanden: Vorschau + Datum + „Neu zeichnen".
- **Karte „Handschriftlich auf Papier (optional)"** — neutral, erklärt wann sinnvoll.
- **Zwei Info-Boxen** unten: Pflegekasse (sky, ✅) und DRV (amber, ⚠️ mit Option A/B).
- Lädt/speichert via existierendem `loadProfilePrivate` / `saveProfilePrivate` (`signature_data`). Kein Schema-Change nötig.
- Loggt `create_signature` via `logAccess`.

### 2. `src/components/SignaturePadModal.tsx` (neu)
Dialog-Wrapper um existierenden `SignaturePad`:
- Modal mit Hinweis-Box, Pad, Speichern/Abbrechen
- Reuse `SignaturePad` (nicht duplizieren)
- onSave → speichert in `profiles_private.signature_data`, schreibt Audit-Log, toast

### 3. `src/components/SignatureStatus.tsx` (neu, optional)
Kleine Status-Karte fürs Dashboard:
- „Deine Unterschrift": ✓ gespeichert / ✗ fehlt → CTA
- „DRV V0060": Hinweis + Link zur Antrag-Seite
- Einbau in `Dashboard.tsx`

### 4. Integration
- **`ElternProfile.tsx`**: vorhandene Signatur-UI durch `<SignatureSection />` ersetzen (entfernt den verwirrenden „optional"-Text).
- **`SitterProfile.tsx`**: gleiche Section einbauen.
- **`CreateBillingDialog.tsx`**: Step 4 Review zeigt zusätzlich „✓ Unterschrift vorhanden (gespeichert am …)" für Eltern + Sitter; bei fehlender Eltern-Signatur klare Fehlermeldung mit Link ins Profil. (Sitter-Block existiert schon.)
- **`Dashboard.tsx`**: `<SignatureStatus />` einfügen.

### 5. Copy-Änderungen
- Alle Vorkommen von „Optional: Zeichne deine Unterschrift" entfernen.
- Texte aus dem Master-Prompt (Teil 4) übernehmen.

## Nicht im Scope

- Keine DB-Migration (Felder `signature_data`, `signature_saved_at`-Äquivalent via `updated_at` reichen). Falls separates `signature_saved_at` gewünscht: optional Migration.
- Keine Änderung an PDF-Generatoren (funktioniert bereits).
- Keine Änderung an DRV-Flow (handschriftlich bleibt Pflicht).
- Kein eID-Portal-Integration (nur Hinweis-Text).

## Reihenfolge der Umsetzung
1. `SignaturePadModal.tsx` + `SignatureSection.tsx` bauen
2. In `ElternProfile.tsx` einsetzen, alte Signatur-Snippets ersetzen
3. In `SitterProfile.tsx` einsetzen
4. `SignatureStatus.tsx` + Dashboard-Einbau
5. `CreateBillingDialog`: Eltern-Signatur-Gate + Status-Anzeige
6. Smoke-Test: zeichnen → speichern → PDF erzeugen → Signatur sichtbar

## Frage vor Start
- **`signature_saved_at`/`signature_ip` als eigene Spalten** in `profiles_private` anlegen, oder reicht `updated_at` + Audit-Log für IP/UA? (Empfehlung: Audit-Log reicht — DSGVO-Minimierung.)
