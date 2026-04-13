

# Synchronisierte Matching-Struktur: Qualifikationen, Diagnose-Erfahrung & Spezial-Skills

## Überblick
Drei standardisierte Tag-Dimensionen werden eingeführt, die sowohl Sitter (was sie können) als auch Kinder (was sie brauchen) nutzen. Das Matching wird auf ein gewichtetes 3-Prio-System umgestellt.

## Ist-Zustand
- **Sitter**: `sitter_care_competencies` (care_need_type enum) + `sitter_educations` (freie education_type Strings) existieren bereits
- **Kind**: `child_care_needs` (care_need_type enum) + `children.diagnoses` (diagnosis_type enum) + `physical_medical_needs` / `mental_cognitive_needs` (text arrays) existieren bereits
- **Matching**: Aktuell nur auf `care_need_type` Übereinstimmung (60%) + Standort (25%) + Verfügbarkeit (15%)
- **Problem**: Qualifikationen und Spezial-Skills werden im Matching nicht berücksichtigt. Es gibt keine standardisierte Zuordnung zwischen Kind-Bedürfnissen und Sitter-Skills.

## Datenbank-Änderungen

### Neue Tabelle: `special_skills_catalog`
Standardisierter Katalog für Spezial-Skills (z.B. Gebärdensprache/DGS, UK, Magensonde/PEG, Rollstuhl-Handling, Windelwechsel/Pflege).

### Neue Tabelle: `sitter_special_skills`
- `sitter_profile_id`, `skill_key` (text)
- RLS: öffentlich lesbar, Sitter können eigene verwalten

### Neue Tabelle: `child_required_skills`
- `child_id`, `skill_key` (text)
- RLS: Eltern können eigene Kinder verwalten

### Neue Tabelle: `child_required_qualifications`
- `child_id`, `qualification_key` (text)
- RLS: Eltern können eigene Kinder verwalten

Keine Änderung an bestehenden Tabellen nötig. `sitter_educations` wird weiterhin für Qualifikationen genutzt (bereits standardisierte `education_type` Keys).

## Standardisierte Kataloge (als Constants im Code)

**Qualifikationen** (gleiche Keys für Sitter-Ausbildung und Kind-Anforderung):
`heilerziehungspflege`, `erzieher`, `pflegefachkraft`, `integrationshelfer`, `sonderpaedagogik`, `heilpaedagogik`, `ergotherapie`, `logopaedie`, `physiotherapie`, `fruehfoerderung`, `medizinstudent`, `paedagogikstudent`, `assistent`, `sonstiges`

**Spezial-Skills**:
`gebaerdensprache_dgs`, `unterstuetzte_kommunikation_uk`, `magensonde_peg`, `rollstuhl_handling`, `windelwechsel_pflege`, `epilepsie_notfall`, `diabetes_management`, `absaugen`, `beatmung`, `lagerung_transfer`

**Diagnose-Erfahrung**: Bereits über `care_need_type` Enum abgedeckt (19 Typen).

## Code-Änderungen

### 1. Neuer Shared Katalog: `src/lib/matchingCatalog.ts`
- `QUALIFICATION_OPTIONS`: Label + Key für alle Qualifikationen
- `SPECIAL_SKILLS_OPTIONS`: Label + Key für alle Spezial-Skills
- Wiederverwendbar in Sitter-Profil, Kind-Detail und Matching

### 2. Sitter-Profil (`SitterProfile.tsx`)
- Neue Collapsible-Sektion **"Spezial-Skills"** mit Multi-Select Checkboxen
- Laden/Speichern von `sitter_special_skills`
- Ausbildung bleibt wie bisher (`sitter_educations`)

### 3. Kind-Detail (`KindDetail.tsx`)
- Neue Sektion **"Benötigte Qualifikation"**: Eltern wählen welche Ausbildung der Sitter haben sollte
- Neue Sektion **"Benötigte Spezial-Skills"**: z.B. "PEG erforderlich"
- Laden/Speichern von `child_required_qualifications` und `child_required_skills`

### 4. Matching-Hook (`useChildMatching.ts`)
Neues gewichtetes 3-Prio-System:

```text
Prio 1 — Hard Match (40%): Qualifikation + Spezial-Skills
  - Kind braucht PEG → Sitter muss PEG-Skill haben
  - Wenn Hard-Match-Anforderungen existieren und 0 matchen → Score = 0

Prio 2 — Diagnose-Erfahrung (35%): care_need_type Übereinstimmung
  - Wie bisher, aber anteilig von 35 statt 60

Prio 3 — Standort (15%) + Verfügbarkeit (10%)
  - Standort wie bisher
  - Verfügbarkeit reduziert auf 10%
```

Zusätzlich: `matchedQualifications` und `matchedSkills` werden als Arrays zurückgegeben.

### 5. SitterCard (`SitterCard.tsx`)
- Zeigt Match-Gründe: "✓ Qualifikation: Heilerziehungspfleger", "✓ Erfahrung mit Autismus", "✓ Kann PEG"
- Gruppiert nach Qualifikation, Diagnose, Skills

### 6. SitterSuche (`SitterSuche.tsx`)
- Header: "Top-Matches für [Kindname]"
- Sortiert nach neuem Score
- Match-Begründungen sichtbar auf jeder Karte

## Datenschutz
- Alle Matching-Berechnungen bleiben client-seitig
- `child_required_qualifications` und `child_required_skills` sind über RLS nur für den Elternteil lesbar
- Sitter-Daten (Qualifikationen, Skills) sind öffentlich — das ist korrekt

## Dateien
- **Neu**: `src/lib/matchingCatalog.ts`, 3 DB-Migrationen
- **Geändert**: `useChildMatching.ts`, `SitterProfile.tsx`, `KindDetail.tsx`, `SitterCard.tsx`, `SitterSuche.tsx`

