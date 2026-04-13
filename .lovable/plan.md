

# SitterCard: Klarere Badges, Verified-Häkchen & Tooltips

## Probleme (Screenshot)
1. **Trust vs. Match** nicht unterscheidbar — nur zwei Zahlen ohne Label
2. **Ausbildung** zeigt nur grünen Balken statt Text (vermutlich leeres `label`-Feld oder falsches Datenfeld)
3. **Verified-Status** fehlt komplett auf der Karte
4. **Keine Tooltips** — unklar was die Zahlen bedeuten

## Änderungen in `src/components/SitterCard.tsx`

### 1. Badges oben rechts mit Label + Tooltip
- Trust-Badge: `Trust 99` mit Tooltip "Vertrauensscore basierend auf Verifizierung und Erfahrung"
- Match-Badge: `40% Match` mit Tooltip "Übereinstimmung mit den Bedürfnissen deines Kindes"
- Tooltips via shadcn `Tooltip` Komponente (bereits im Projekt)

### 2. Verified-Häkchen neben dem Namen
- Wenn `sitter.is_verified === true`: blaues Häkchen-Icon (`BadgeCheck` aus lucide-react) neben dem Namen
- Tooltip: "Verifizierte Fachkraft"

### 3. Ausbildung-Badges debuggen
- Prüfen ob `sitter.sitter_educations` tatsächlich ein Array mit `label`-Property ist
- Falls das Feld anders heißt (z.B. `education_type` oder `name`), den richtigen Feldnamen verwenden
- Fallback: wenn kein Label vorhanden, Badge nicht rendern

### 4. Diagnose-Match Badges
- Bleiben wie bisher mit grünem Häkchen — keine Änderung nötig

## Dateien
- `src/components/SitterCard.tsx` — alle Änderungen hier

