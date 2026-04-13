

# Automatisches Matching-System: Eltern-Kind ↔ Sitter

## Überblick
Die klassische Filter-Suche wird durch ein personalisiertes Matching ersetzt. Eingeloggte Eltern sehen sofort empfohlene Sitter pro Kind, basierend auf Fachkompetenz, Standort und Verfügbarkeit. Das Matching läuft vollständig im Client — sensible Daten verlassen nie den Browser.

## Warum keine neuen DB-Felder nötig sind
Die Datenstruktur existiert bereits:
- **Kind-Bedürfnisse**: `child_care_needs.care_need_type` + `children.diagnoses`
- **Sitter-Kompetenzen**: `sitter_care_competencies.care_need_type`
- **Standort**: `profiles.postal_code` + `plz_geodata` (lat/lon)
- **Verfügbarkeit**: `sitter_availability_slots`

Neue JSONB-Felder (`needs_tags`, `skills_tags`) sind redundant und werden übersprungen.

## Änderungen

### 1. Neuer Hook: `src/hooks/useChildMatching.ts`
Zentrale Matching-Logik als Hook:
- Lädt Kinder des eingeloggten Elternteils inkl. `child_care_needs`
- Lädt alle Sitter mit Kompetenzen, Profil, Verfügbarkeit
- Lädt PLZ-Geodaten für Distanzberechnung
- Berechnet pro Kind einen Match-Score für jeden Sitter

**Scoring-Algorithmus (gewichtet):**

```text
Gesamt = Fachlich (60%) + Standort (25%) + Verfügbarkeit (15%)

Fachlich:
  - Jeder übereinstimmende care_need_type: anteilig von 60 Punkten
  - Bonus: Diagnose-Tags aus children.diagnoses (client-seitig entschlüsselt)

Standort:
  - < 5km = 25 Punkte, < 15km = 20, < 30km = 10, > 30km = 5

Verfügbarkeit:
  - Hat Slots in den nächsten 7 Tagen: bis 15 Punkte
```

- Entschlüsselung von `children.diagnoses` via `decryptFields()` falls encrypted
- Alles im Client — keine Diagnosen auf dem Server sichtbar

### 2. Umbau: `src/pages/SitterSuche.tsx`
Kompletter Umbau der Suchseite:

**Wenn eingeloggt mit Kindern:**
- Header: "Hey, wir haben automatisch die Sitter gefunden, die am besten zu den Bedürfnissen deines Kindes passen!"
- Kind-Auswahl als horizontale Chip-Leiste (falls mehrere Kinder)
- Sektion: "Empfohlene Sitter für [Kindname]"
- Sortierung nach Match-Score (absteigend)
- Filter bleiben optional verfügbar als Ergänzung

**Wenn nicht eingeloggt oder keine Kinder:**
- Fallback auf bestehende Filter-Suche (wie bisher)

### 3. Update: `src/components/SitterCard.tsx`
- Match-Badge wird prominent: "🔥 95% Match" statt nur "95% Match"
- Neues Emoji-Prefix bei hohen Scores (≥90%)

### 4. Keine Datenbankänderungen
Alle benötigten Tabellen und Felder existieren bereits. Keine Migration nötig.

## Datenschutz-Konzept
- Diagnosen aus `children.diagnoses` werden nur client-seitig entschlüsselt (via `decryptField` aus `encryption.ts`)
- Die entschlüsselten Werte werden nur im Speicher für den Score genutzt, nie an den Server gesendet
- Sitter-Kompetenzen sind öffentlich (RLS: `true` für SELECT) — das ist korrekt, da es keine sensiblen Daten sind
- Das Matching passiert ausschließlich im Browser des Elternteils

## Technische Details
- Dateien: `useChildMatching.ts` (neu), `SitterSuche.tsx` (Umbau), `SitterCard.tsx` (Badge-Update)
- Keine Edge Functions nötig — Client-only Matching
- Bestehende `calculateMatchScore` in SitterSuche wird durch den Hook ersetzt
- Distanzberechnung nutzt Haversine-Formel (bereits als DB-Funktion vorhanden, wird im Client nachgebaut)

