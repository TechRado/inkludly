## Sanfte Refaktorierung der Sitter-Profil-Seite

Die bestehende `SitterProfile.tsx` (1162 Zeilen, 9 `SectionCollapsible`-Sektionen) bleibt inhaltlich erhalten. Wir gruppieren sie in eine **Tab-Navigation** und ergänzen Profile-Completion, Validierung und Mobile-Polish — **ohne** vollständigen Wizard-Rewrite und **ohne** State-/Daten-Logik anzufassen.

### Tab-Mapping (bestehende Sektionen → 5 Tabs)

```text
Tab "Profil"         → Persönliche Daten
Tab "Verfügbarkeit"  → Meine Verfügbarkeit
Tab "Erfahrungen"    → Erfahrungen + Ausbildung
Tab "Abrechnung"     → Daten für Pflegekassen-Abrechnung + Digitale Unterschrift
Tab "Dokumente"      → Zertifikate
Tab "Buchungen"      → Offene Anfragen + Einsatz-Archiv + Einsatz-Nacherfassungen
                       (bleiben auf der Seite, aber gebündelt im letzten Tab,
                        damit das Profil-Bereich sauber bleibt)
```

Begründung für „Buchungen bleiben hier": die Sektionen hängen am gleichen `sitterProfile`-State, und es existiert bereits `/buchungen` als Sitter-Übersicht — eine zusätzliche Doppelung wäre verwirrend. Hier nur als Tab gruppieren.

### Änderungen pro Bereich

**1. `src/pages/SitterProfile.tsx`**
- Wrap der Sektionen in `<Tabs>` (shadcn) mit den 6 Tabs oben.
- `useState<string>("profil")` für aktiven Tab; Persistenz via `localStorage("sitter-profile-tab")`.
- `defaultOpen` der `SectionCollapsible` bleibt erhalten (in einem Tab gibt es i.d.R. nur 1–2 Sektionen).
- Profile-Completion-Bar oben über den Tabs:
  - Berechnung aus Pflichtfeldern: `avatarUrl`, `fullName`, `bio.length≥30`, `city`, `hourlyRate>0`, `timeSlots.length>0`, `careCompetencies.length>0`, `billingStreet & billingCity & billingPostalCode & billingPhone & billingEmail`.
  - Anzeige `x % vollständig` + Liste fehlender Punkte als Tooltip.
  - Tab-Trigger zeigen `•`-Indikator wenn ein Pflichtfeld in dem Tab fehlt.
- "Ungespeicherte Änderungen" Warning via `beforeunload`, gesteuert durch ein neues `dirty`-Flag, das in den vorhandenen `setX`-Settern via Wrapper gesetzt wird. (Minimal: ein `useEffect`, das bei Änderung relevanter States `setDirty(true)` setzt; `handleSave` setzt es zurück.)

**2. Validierung (zentraler Helper + UI-Feedback)**
- Neue Datei `src/lib/sitterProfileValidation.ts`:
  - `validateBasics({ fullName, city, bio, avatarUrl })`
  - `validateBilling({ street, houseNumber, postalCode, city, phone, email, birthDate, taxId })`
  - `validateAvailability(slots)`
  - Jede Funktion liefert `{ ok: boolean; errors: Record<string,string> }`.
  - Regeln: E-Mail-Regex, PLZ = 5 Ziffern, Telefon mind. 6 Zeichen, Geburtsdatum ≥ 18 J., TaxID optional aber falls gesetzt 11 Ziffern, Bio min 30 Zeichen.
- In `SitterProfile.tsx` wird `errors`-State gehalten; `handleSave` ruft die zuständigen Validatoren auf, bricht bei Fehler mit Toast ab und scrollt zum ersten Tab mit Fehler.
- Inputs erhalten `aria-invalid` + roten Border + `<p className="text-xs text-danger">` darunter.

**3. Mobile + Polish**
- Tab-Liste: `overflow-x-auto` mit `snap-x`, große Touch-Targets (`min-h-11`).
- Avatar-Upload: vor Upload Datei prüfen (`file.type.startsWith("image/")`, `size ≤ 2MB`), client-side Resize auf 400×400 WebP via Canvas (neue Helper-Funktion `src/lib/imageResize.ts`). Reduziert die aktuell ungebremsten Storage-Uploads.
- Bestätigungs-Dialog (`AlertDialog`) vor `sitter_documents`-Delete (aktuell direkter Delete).

**4. Sitter-Variante der Signature-Section**
- Neue Komponente `src/components/SignatureSectionSitter.tsx` (auf Basis der existierenden `SignatureSection`):
  - Wording angepasst: „Du unterschreibst Leistungsnachweise, die Eltern bei der Pflegekasse einreichen."
  - DRV/V0060-Block entfernt (gilt nur für Eltern).
  - Pflicht-Checkbox „Ich bestätige, dass ich nur tatsächlich geleistete Stunden bestätige." muss aktiviert sein, bevor `SignaturePadModal` öffnet.
  - Optional, kein „erforderlich"-Label.
- `SitterProfile.tsx` nutzt `SignatureSectionSitter` statt `SignatureSection`.
- Bestehende `SignatureSection` (Eltern) bleibt unverändert.

### Was NICHT angefasst wird

- `BookingManager`, `CompletedBookingsList`, `PendingTrackingsList`, `ManualTrackingDialog`, `CareNeedsSelector`, `AvailabilityCalendar`, `AiSkillSuggestions`, `LanguagePicker` — werden nur in Tabs gerendert, nicht refaktoriert.
- Datenbank-Schema, RLS, Edge Functions.
- Eltern-`SignatureSection`.

### Neue / geänderte Dateien

```text
src/pages/SitterProfile.tsx                 (refactor: Tabs + Completion + Validation-Hookup)
src/components/SignatureSectionSitter.tsx   (neu)
src/lib/sitterProfileValidation.ts          (neu)
src/lib/imageResize.ts                      (neu)
```

### Aufwand

~3–4 h Implementierung + Tests, ohne Risiko für bestehende Booking/Tracking-Logik.
