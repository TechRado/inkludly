

## Plan: Spezialisierungen aufräumen und datengetriebene Badges als Auszeichnungen hervorheben

### Zusammenfassung

Die auswählbaren Spezialisierungen im Sitter-Profil werden auf vier reduziert. Die datengetriebenen Badges (Zuverlässig, Erfahren) bleiben als automatische Auszeichnungen bestehen und werden visuell stärker hervorgehoben -- sie sind nicht auswählbar, sondern werden verdient.

### Schritt 1 — DB-Migration: Enum-Werte bereinigen

Eine Migration entfernt die Enum-Werte `uk_profi` und `krisensicher` aus `specialization_type` und fügt `rollstuhl` hinzu. Bestehende Zeilen in `sitter_profile_specializations` mit den alten Werten werden vorher gelöscht.

Neue Enum-Werte:
- `autismus_buddy` (bleibt)
- `pflege_erfahren` → umbenannt zu **"Medizinische Begleitung"** (Label-Änderung, DB-Wert bleibt)
- `gebaerdensprache` (bleibt)
- `rollstuhl` (neu)

### Schritt 2 — TrustBadge.tsx anpassen

- `SPECIALIZATION_BADGES`: `uk_profi` und `krisensicher` entfernen, `rollstuhl` hinzufügen (Icon: ein passendes Accessibility-Icon, Variante: `warm`).
- `pflege_erfahren` Label/Description auf "Medizinische Begleitung" aktualisieren.
- Dynamische Badges (`computeDynamicBadges`): Visuell als **Auszeichnung** gestalten — goldener Rahmen, Stern-/Pokal-Icon, "Auszeichnung"-Label. Die `gold`-Variante bekommt kräftigere Styles (z.B. goldener Gradient-Hintergrund, dickerer Border).

### Schritt 3 — SitterProfile.tsx (Profil-Formular)

- `SPECIALIZATIONS`-Array auf die vier neuen Werte reduzieren: `autismus_buddy`, `gebaerdensprache`, `rollstuhl`, `pflege_erfahren`.
- Labels aktualisieren (Medizinische Begleitung, Rollstuhl).
- Hinweis ergänzen, dass Auszeichnungen wie "Zuverlässig" automatisch verdient werden.

### Schritt 4 — SitterSuche.tsx (Such-Filter)

- `SPECIALIZATIONS`-Array analog anpassen (gleiche 4 Werte).
- Labels aktualisieren.

### Schritt 5 — SitterDetail.tsx (Detailseite)

- Badges-Sektion in zwei Bereiche aufteilen:
  1. **Spezialisierungen** — die vom Sitter gewählten Badges
  2. **Auszeichnungen** — die datengetriebenen Badges mit goldenem Highlight, z.B. mit einem kleinen "Verdient"-Tag

### Technische Details

- Neue DB-Migration: `DELETE` alte Werte aus `sitter_profile_specializations`, dann Enum-Typ anpassen (`rollstuhl` hinzufügen, `uk_profi`/`krisensicher` entfernen).
- Gold-Variante in `TrustBadge.tsx` aufwerten: stärkerer visueller Kontrast (gradient background, Award-Icon).
- Kein neuer State nötig — dynamische Badges werden weiterhin über `computeDynamicBadges` berechnet.

