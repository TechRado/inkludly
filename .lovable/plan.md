

# SitterDetail Überarbeitung — Daten-Synchronisierung & Design

## Probleme im aktuellen Code

1. **Kritischer Fetch-Bug**: `Promise.all` hat 6 Einträge aber nur 5 Variablen in der Destrukturierung. `sitter_care_competencies` wird nie korrekt zugewiesen.
2. **Doppelte Query**: `sitter_educations` wird zweimal abgefragt (Zeile 81+82), `setEducations` zweimal aufgerufen (Zeile 88+89).
3. **VerifiedBadge** blendet sich aus wenn `trustScore < 80` — muss unabhängig vom Score funktionieren.

## Änderungen

### Datei 1: `src/pages/SitterDetail.tsx`

**Fetch-Fix (Zeile 78-91)**:
- Entferne die doppelte `sitter_educations`-Query
- Korrigiere die Destrukturierung auf 5 Einträge: `revRes, tsRes, eduRes, verifRes, compRes`
- Korrekte Zuordnung: `compRes` → `sitter_care_competencies`

**Header — "Erste Hilfe" Highlight (nach Zeile 170)**:
- Prüfe ob `competencies` einen Eintrag mit `care_need_type` enthält, der "erste_hilfe" o.ä. entspricht UND `is_ai_verified === true`
- Falls ja: Zeige neben dem Namen ein kleines rotes Kreuz-Icon (`Cross` aus lucide-react oder ein `Plus` in Rot) mit Text "✓ Erste Hilfe aktuell"

**Qualifikationen (Zeile 292-328)**: Bereits sauber — nur `educations`-Badges und `experience_years`. Keine Freitext-Anzeige mehr. Bleibt.

**Fachkompetenzen (Zeile 330-343)**: Bereits korrekt implementiert — `ShieldCheck` für `is_ai_verified`, normaler Haken sonst. Bleibt, aber Badge-Farben verfeinern: verifizierte = blau statt grün (Sky-Blue für 🛡️).

**Besonderes (Zeile 356-364)**: Bereits sauber — nur `has_pets` und `is_smoker`. Bleibt.

**Verfügbarkeit (Zeile 367-376)**: Bereits `TimeSlotGrid` im `readOnly`-Modus. Bleibt.

**Design-Update für alle Karten**:
- `rounded-2xl` → `rounded-[1.25rem]` (etwas weicher)
- Schatten hinzufügen: `shadow-[0_2px_12px_rgba(0,0,0,0.04)]`
- Farbliche Akzente: Mint/Sky-Blue/Pastell-Rose für die verschiedenen Sektionen

### Datei 2: `src/components/VerifiedBadge.tsx`

**Tooltip-Text ändern**: "✓ Identität und Fachzeugnisse durch inkludly-KI und Administration erfolgreich geprüft."

**Kriterien anpassen**: Trust-Score-Bedingung (`≥ 80`) entfernen. Badge zeigt sich wenn `isVerified === true` — das ist der zentrale Vertrauensbeweis.

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/pages/SitterDetail.tsx` | Fetch-Bug fixen, "Erste Hilfe"-Highlight, Design-Polish, verifizierte Badges blau |
| `src/components/VerifiedBadge.tsx` | Tooltip-Text, Trust-Score-Bedingung entfernen |

