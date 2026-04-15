

# Muttersprache & Weitere Sprachen — Trennung einführen

## Übersicht
Aktuell gibt es nur ein flaches `languages`-Array ohne Unterscheidung. Ziel: Nutzer (Sitter UND Eltern) geben separat Muttersprache(n) und weitere Sprachen an. Mehrere Muttersprachen sind möglich (zweisprachige Kinder/Familien).

Für Kinder: Da Sprachen aktuell nur auf dem Eltern-Profil liegen, fügen wir ein eigenes `languages`/`native_languages`-Feld auf der `children`-Tabelle hinzu — denn das Kind spricht die Sprachen, nicht nur die Eltern.

## Datenbank-Änderungen

### Migration 1: Neue Spalten
```sql
-- Sitter: native_languages hinzufügen
ALTER TABLE sitter_profiles
  ADD COLUMN native_languages text[] NOT NULL DEFAULT '{}';

-- Eltern-Profil: native_languages hinzufügen  
ALTER TABLE profiles
  ADD COLUMN native_languages text[] NOT NULL DEFAULT '{}';

-- Kinder: eigene Sprachfelder
ALTER TABLE children
  ADD COLUMN native_languages text[] NOT NULL DEFAULT '{}',
  ADD COLUMN languages text[] NOT NULL DEFAULT '{}';
```

Bestehende `languages`-Daten bleiben erhalten und werden als "weitere Sprachen" interpretiert.

## UI-Änderungen

### SitterProfile.tsx
- Abschnitt "Gesprochene Sprachen" wird aufgeteilt in:
  - **Muttersprache(n)** — gleicher Sprach-Picker, Multi-Select, Badge-Farbe anders (z.B. emerald)
  - **Weitere Sprachen** — wie bisher, Badge-Farbe bleibt neutral
- Speichern: `native_languages` + `languages` getrennt in DB

### ElternProfile.tsx
- Gleiche Aufteilung: Muttersprache(n) der Familie + weitere Sprachen
- Zusätzlich: Pro Kind im Kinderprofil Sprachen angeben können (Muttersprache(n) + weitere)

### SitterDetail.tsx (Anzeige)
- Sprachen-Bereich zeigt Muttersprachen mit Label "Muttersprache" + Weitere separat
- z.B. "🏠 Deutsch, Türkisch" + "Englisch, Französisch"

### KindDetail.tsx
- Zeigt Sprachen des Kindes an (Muttersprache(n) + weitere)

## Dateien

| Datei | Änderung |
|---|---|
| Migration | `native_languages` auf `sitter_profiles`, `profiles`, `children`; `languages` auf `children` |
| `src/pages/SitterProfile.tsx` | Zwei getrennte Picker: Muttersprache(n) + weitere |
| `src/pages/ElternProfile.tsx` | Zwei getrennte Picker für Eltern + pro Kind |
| `src/pages/SitterDetail.tsx` | Anzeige mit Muttersprache-Label |
| `src/pages/KindDetail.tsx` | Sprachen-Anzeige für Kind |

