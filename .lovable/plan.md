

# SitterDetail Match-Card: Aufräumen & Fließtext

## Problem
Die Match-Card auf der Sitter-Detailseite zeigt irrelevante Infos:
- "Distanz fließt ins Matching ein" — nichtssagend
- Verfügbarkeit — wird individuell angefragt, kein Matching-Faktor
- Kein erklärender Fließtext, warum der Sitter passt

## Änderungen in `src/pages/SitterDetail.tsx`

### 1. Standort-Zeile vereinfachen
Nur Stadt anzeigen + ob im Radius (✓/✗). Kein "Distanz fließt ein"-Text.
```
Standort: Berlin – ✓ In deinem Umkreis
```

### 2. Verfügbarkeit-Zeile komplett entfernen
Die ganze `CalendarCheck`-Sektion (Zeilen 245-251) raus. Import von `CalendarCheck` entfernen.

### 3. Dynamischen Fließtext generieren
Unter den Badges einen kurzen Satz bauen aus den verfügbaren Daten:
- Gematchte Diagnosen aus `currentMatch.matchedNeeds`
- Erfahrungsjahre aus `sitter.experience_years`
- Ausbildung aus `sitter.sitter_educations` (wird bereits im Hook mit-geladen)

Beispiel-Output:
> „Hat Erfahrung mit Autismus und ADHS. 9 J. Erfahrung als Heilerziehungspfleger."

Logik:
- Wenn matchedNeeds vorhanden → "Hat Erfahrung mit [Need1] und [Need2]."
- Wenn experience_years > 0 → "X J. Erfahrung"
- Wenn sitter_educations vorhanden → "als [Education Label]."
- Fallback wenn nichts vorhanden: keinen Text anzeigen

### 4. Educations-Daten in SitterDetail laden
Die `sitter_educations` werden bereits im `useChildMatching` Hook geladen. Auf der Detail-Seite muss ich prüfen ob `fetchAll` sie auch lädt — falls nicht, den Select erweitern um `sitter_educations (education_type, label)`.

## Dateien
- `src/pages/SitterDetail.tsx` — Match-Card anpassen

