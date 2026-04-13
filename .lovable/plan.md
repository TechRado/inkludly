

# Familienprofil: Dropdowns geschlossen + Sprachen-Auswahl

## Änderungen

### 1. Alle Sektionen standardmäßig geschlossen
In `ElternProfile.tsx`, Zeile 45: `expandedSection` von `"familie"` auf `null` ändern.

### 2. Sprachen-Feld zur Datenbank hinzufügen
Migration: `ALTER TABLE profiles ADD COLUMN languages text[] NOT NULL DEFAULT '{}';`
Das Profil bekommt ein `languages`-Array — identisch zum Sitter-Profil.

### 3. Sprachen-Auswahl im Familie-Bereich
Gleiche `COMMON_LANGUAGES`-Liste wie beim Sitter (inkl. Gebärdensprache, Leichte Sprache) als wiederverwendbare Konstante extrahieren oder direkt in ElternProfile einfügen.

UI: Popover mit Suchfeld + Chip-Anzeige, identisch zum Sitter-Profil. Platzierung: nach den Toggle-Chips (Haustiere/Raucher), vor "Über uns".

### 4. Speichern/Laden
- `fetchData`: languages aus Profil laden
- `handleSaveProfile`: languages mitspeichern
- State: `selectedLanguages` hinzufügen

## Dateien
- `src/pages/ElternProfile.tsx` — expandedSection `null`, Sprachen-UI + State
- Migration — `languages` Spalte auf profiles

