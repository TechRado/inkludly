

# SitterCard aufräumen

## Problem (Screenshot-Referenz)
Die Karte zeigt zu viele Badge-Reihen: Kompetenzen (Autismus, ADHS...), Sprachen/Raucher/Haustier-Icons, und nochmal Match-Reasons — das ist redundant und verwirrend.

## Änderungen in `src/components/SitterCard.tsx`

### 1. Trust-Score neben Match-Score (oben rechts)
- Trust-Score aus der Zeile unter dem Namen entfernen (Zeile 111-114)
- Stattdessen oben rechts neben dem Match-Badge anzeigen: `Trust 80 | 40% Match`

### 2. Alle "Toggle-Badge"-Reihen entfernen
- **Competencies-Badges** (Zeilen 128-149) — komplett löschen
- **Sprachen/Raucher/Haustier-Badges** (Zeilen 152-160) — komplett löschen
- **Match-Reasons** (Zeilen 163-172) — behalten, aber umbauen

### 3. Nur noch zwei Info-Blöcke unter dem Bio
- **Ausbildung**: Aus `sitter.sitter_educations` die Labels anzeigen (z.B. "Sonderpädagoge", "Heilerziehungspfleger") — einfache Text-Badges
- **Diagnose-Match**: Die `matchedNeeds` mit grünem Häkchen-Badge (wie bisher, aber als einzige Badge-Reihe)

### Ergebnis
Karte wird deutlich aufgeräumter: oben rechts Trust + Match, darunter Name/Ort/Preis, Bio, Ausbildung, und nur die gematchten Diagnosen mit ✓.

