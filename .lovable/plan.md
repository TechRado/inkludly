

# Speichern-Button aufräumen im Sitter-Profil

## Problem
Die sticky Action Bar am unteren Rand enthält neben dem Speichern-Button auch einen "Einnahmen & Abrechnung"-Link. Das sieht unaufgeräumt aus, der Button ist nicht zentriert, und die Bar wirkt überladen.

## Lösung
- **"Einnahmen & Abrechnung" entfernen** aus der sticky Bar — dieser Link gehört nicht hierhin (ist über Navigation erreichbar)
- **Speichern-Button zentrieren** und nur bei persönlichen Daten anzeigen
- Da Kalender, Kompetenzen, Dokumente etc. bereits automatisch gespeichert werden (direkte DB-Writes bei Toggle/Upload), wird der Button-Text auf **"Persönliche Daten speichern"** geändert
- Die `handleSaveAll`-Funktion wird beibehalten, aber der Button bekommt einen klareren Fokus

## Änderungen

### `src/pages/SitterProfile.tsx` (Zeilen 974–995)
- "Einnahmen & Abrechnung"-Button aus der sticky Bar entfernen
- `flex items-center justify-between` → `flex items-center justify-center`
- Button-Text: "Persönliche Daten speichern" statt "Profil & Kalender speichern"
- Button zentriert, volle Breite auf Mobile (`w-full sm:w-auto`)

