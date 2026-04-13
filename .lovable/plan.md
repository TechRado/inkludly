

# Diagnose-UI synchronisieren & Spezial-Skills entfernen

## Problem
- **Sitter "Erfahrungen"** nutzt `CareNeedsSelector` mit 19 `care_need_type`-Werten in 5 Kategorien (Neurodivergenz, Kognition, Körper, Medizin, Sinne)
- **Kind "Diagnosen"** nutzt ein komplett anderes UI: 6 `diagnosis_type` Chips (Autismus, ADHS, Down-Syndrom...) mit Sub-Chips — diese Daten fließen NICHT ins Matching ein
- Das Matching läuft auf `child_care_needs` (`care_need_type`) — aber die Eltern sehen dieses Feld nicht prominent
- Die **Spezial-Skills** Sektion im Sitter-Profil soll entfernt werden

## Änderungen

### 1. `src/pages/KindDetail.tsx` — Diagnosen-Sektion ersetzen
- Die alte "Diagnosen" `SectionCard` (DIAGNOSIS_CATEGORIES mit Chip-Cloud + Sub-Chips) **entfernen**
- Stattdessen die `CareNeedsSelector`-Komponente einbauen — gleiche UI wie beim Sitter
- Label: "Diagnosen & Bedürfnisse"
- Speichert in `child_care_needs` (wie bisher über `editCareNeeds`)
- Die alten States `editDiagnoses`, `editDiagnosisSubChips` und die `DIAGNOSIS_CATEGORIES` Konstante entfernen
- Die "Pflege- & Assistenzbedarf" Sektion und `ASSISTANCE_GROUPS` ebenfalls entfernen, da alles durch `CareNeedsSelector` abgedeckt wird (Rollstuhl, PEG, UK etc. sind dort bereits enthalten)
- `diagnosis_type` Import und zugehörige Logik bereinigen

### 2. `src/pages/KindDetail.tsx` — Save-Logik vereinfachen
- `diagnoses` Array wird nicht mehr ins `children`-Update geschrieben (oder leer gelassen)
- `physical_medical_needs` wird nicht mehr aus Sub-Chips/Assistance zusammengebaut
- Nur noch `child_care_needs` wird gespeichert (bereits implementiert)

### 3. `src/pages/SitterProfile.tsx` — Spezial-Skills Sektion entfernen
- Die gesamte "Spezial-Skills" Collapsible (Zeilen 719-753) löschen
- State `specialSkills` und zugehörige Load/Save-Logik für `sitter_special_skills` entfernen
- Import von `SPECIAL_SKILLS_OPTIONS` aus `matchingCatalog` entfernen

### 4. `src/hooks/useChildMatching.ts` — Matching vereinfachen
- `sitter_special_skills` Query entfernen
- Qualifikations-Bonus nur noch auf `sitter_care_competencies` + `sitter_educations` basieren
- Scoring bleibt: Diagnose (50%) + Standort (25%) + Verfügbarkeit (15%) + Qualifikations-Bonus (10%)

### Keine DB-Änderungen nötig
Die Tabellen bleiben bestehen, werden nur nicht mehr im UI genutzt.

## Ergebnis
Eltern und Sitter nutzen exakt dieselbe Checkbox-Liste (`CareNeedsSelector`). Eltern wählen "Was hat mein Kind?", Sitter wählen "Womit habe ich Erfahrung?" — das Matching vergleicht direkt die Schnittmenge.

