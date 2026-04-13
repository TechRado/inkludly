---
name: Binary Matching System
description: 100% Match = radius OK (dist ≤ sitter max_radius_km) AND all child care_needs covered by sitter competencies
type: feature
---
## Matching-Algorithmus (Binary)

Zwei binäre Faktoren bestimmen einen "100% Match":

1. **Radius**: Distanz(Eltern, Sitter) ≤ sitter.max_radius_km → TRUE
2. **Skills**: Sitter deckt ALLE child_care_needs ab → TRUE

Beide TRUE → `isFullMatch = true` → Badge "🛡️ 100% Match"

Scoring für Sortierung:
- 100 = full match
- 70 = skills OK, radius nicht
- 50 = radius OK, skills nicht
- 0-40 = partial skills match

Keine prozentuale Abstufung nach Kilometern. Keine Verfügbarkeits-Komponente.
