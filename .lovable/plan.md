
# § 39 SGB XI – PDF-Antrag kassenkonform machen

Ziel: Jeder generierte Verhinderungspflege-Antrag erfüllt die formalen TK-Anforderungen. Fehlende Daten werden VOR PDF-Erstellung blockiert, mit klarem Fix-Pfad zum jeweiligen Profil.

## Aktueller Datenbestand (was es schon gibt)

- `profiles_private`: `street`, `house_number` ✅ (PLZ/Stadt aus `profiles.postal_code` / `profiles.city`)
- `sitter_profiles_private`: `address` (Freitext, einzeiliger String), `birth_date`, `phone`, `tax_id`
- `children`: `health_insurance`, `insurance_number`, Pflegegrad, Geburtsjahr ✅
- `sitter_profiles`: `qualifications` (Freitext), plus Tabelle `sitter_educations`

Lücken:
1. Eltern haben keine Telefonnummer (nice-to-have, nicht TK-blocking)
2. Sitter-Adresse ist EIN Freitext-Feld → keine Validierung möglich
3. Sitter hat keine **Qualifikations-Kategorie** (Familie / Ungelernt / Gelernt / Fachkraft) – nur Freitext
4. Sitter hat keine Email für Antrag (Auth-Email existiert, aber nicht im Profil sichtbar)
5. Keine Pre-Flight-Validation in `CreateBillingDialog`

## Schritt 1 – DB-Migration

`sitter_profiles_private` aufsplitten + Kategorisierung:
- `street` (text)
- `house_number` (text)
- `postal_code` (text)
- `city` (text)
- `email` (text) – für TK-Rückfragen
- `qualification_category` (text, enum-like: `family` | `unskilled` | `skilled` | `professional`)
- `qualification_description` (text) – Freitext für „Altenpfleger, 5 Jahre Erfahrung"

Bestehendes `address` bleibt als Fallback erhalten (nicht löschen, nur zusätzliche Felder).

## Schritt 2 – SitterProfile UI

Neuer Block „Daten für Pflegekassen-Abrechnung (§ 39 SGB XI)" in `src/pages/SitterProfile.tsx`:
- Pflichtfelder: Straße, Hausnummer, PLZ, Ort, Telefon, Geburtsdatum
- Empfohlen: Email (Auto-fill aus Auth)
- Pflicht: Qualifikations-Kategorie (Dropdown) + Beschreibung (Textarea)
- Inline-Hinweis: „Diese Daten werden automatisch in jeden Verhinderungspflege-Antrag eingefügt."

## Schritt 3 – ElternProfile UI

`src/pages/ElternProfile.tsx`: bestehenden Adress-Block (Straße/Hausnummer/PLZ/Ort) als **required für Antrag** markieren mit Hinweistext.

## Schritt 4 – KindDetail UI

`src/pages/KindDetail.tsx`: `health_insurance` + `insurance_number` als für Abrechnung erforderlich kennzeichnen (Hinweis-Banner falls leer).

## Schritt 5 – Pre-Flight-Validation in CreateBillingDialog

Neue Funktion `validateBillingReadiness({ parent, child, sitter })` in `src/lib/billingValidation.ts`:

```text
Returns: { ok: boolean; missing: Array<{
  scope: 'parent' | 'child' | 'sitter';
  field: string;
  label: string;
  link: string;       // /eltern/profil | /kind/:id | /sitter/profil
}> }
```

Geprüft wird:
- Parent: street, house_number, postal_code, city
- Child: health_insurance, insurance_number, care_level
- Sitter: street, house_number, postal_code, city, phone, qualification_category, qualification_description

In `CreateBillingDialog` beim Öffnen / vor PDF-Generierung:
- Wenn `!ok` → Modal „Antrag kann noch nicht erstellt werden" mit Checkliste der fehlenden Felder, jeweils mit Button „Jetzt ergänzen" → Navigation zur passenden Seite
- Wenn `ok` → bisheriger Flow

## Schritt 6 – PDF Auto-Population

`src/lib/generateSitterBillingPdf.ts` erweitern:
- Antragsteller-Adresse: `{street} {house_number}, {postal_code} {city}` statt nur PLZ + Ort
- Ersatzpflegeperson-Adresse: gleiche Struktur aus neuen Feldern (Fallback: bestehendes `address`)
- Neuer Absatz „Qualifikation der Ersatzpflegeperson":
  - Kategorie-Label (z.B. „Gelernte Pflegekraft")
  - Freitext-Beschreibung
- Neuer Absatz „Vereinbarung": fester Text „Stundensatz wurde über die Plattform inkludly vereinbart und elektronisch bestätigt (siehe Bestätigungscode)."
- Kontaktblock Ersatzpflegeperson: Telefon + Email für Kassen-Rückfragen

`SitterBillingInput` & `CreateBillingDialog` Loader entsprechend erweitern.

## Schritt 7 – Plausibilitäts-Warnung Stundensatz (optional, Soft-Warning)

In `CreateBillingDialog` direkt vor PDF-Erstellung:
- `family` + Satz > 20 € → Warnhinweis (nicht-blockierend)
- `unskilled` + Satz > 25 € → Warnhinweis
- `skilled` + Satz > 45 € → Warnhinweis

User kann „Trotzdem fortfahren" wählen.

## Out of Scope (bewusst nicht jetzt)

- Eltern-Telefon (TK fordert es nicht zwingend)
- Datei-Upload für Qualifikations-Zertifikat (separates Feature)
- Hard-Validation des Stundensatzes (nur Soft-Warning)
- Versichertennummer-Format-Check (Kassen variieren)

## Technische Reihenfolge

1. Migration (Schritt 1) – Approval erforderlich
2. `privateProfile.ts` Typen + Loader/Saver erweitern
3. SitterProfile UI-Block + ElternProfile/KindDetail Hinweise
4. `billingValidation.ts` + Pre-Flight-Modal in CreateBillingDialog
5. PDF-Generator + neue Felder durchreichen
6. Soft-Warning Stundensatz
