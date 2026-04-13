

# Matching-Algorithmus: Nur Diagnosen + Radius

## Problem
Verfügbarkeit (15%) und Qualifikations-Bonus (10%) verfälschen den Match-Score. Eltern wollen wissen: "Kann dieser Sitter mit den Diagnosen meines Kindes umgehen?" und "Ist er in der Nähe?" — die Verfügbarkeit wird individuell angefragt.

## Änderungen in `src/hooks/useChildMatching.ts`

### Neues Scoring: Diagnose (70%) + Radius (30%)
- **Diagnose-Match (70%)**: Anteil der gematchten Bedürfnisse × 70. Wenn Kind keine Bedürfnisse hat und Sitter Kompetenzen hat → 30 Punkte.
- **Radius (30%)**: < 5 km = 30, < 15 km = 22, < 30 km = 12, sonst 3. Kein Geo = 5.

### Entfernen
- `availabilityMap` State und den ganzen Availability-Fetch (`sitter_availability_slots` Query)
- Availability-Score Berechnung
- Qualifikations-Bonus Berechnung
- Kommentar aktualisieren auf `Scoring: Diagnosis (70%) + Location (30%)`

### Ergebnis
Score spiegelt nur wider, was Eltern interessiert: Kompetenz-Match + Nähe. Karte wird klarer, 80% Match heißt "passt gut zu den Diagnosen und ist in der Nähe".

## Dateien
- `src/hooks/useChildMatching.ts` — einzige Datei

