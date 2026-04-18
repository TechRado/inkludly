
## Plan: Pflegedienst-Hinweis in CTA-Button umwandeln

Datei: `src/components/BudgetBoosterCard.tsx`, Zeilen 274–281.

### Änderung
Den passiven Info-Hinweis („Pflegedienst-Booster nicht aktiv …") durch einen klickbaren CTA-Button ersetzen, der zum Budget-Wizard (`/budget-wizard`) navigiert.

**Neuer Inhalt:**
- Gepunkteter emerald-grüner Rand, hellgrüner Hintergrund mit Hover-State
- 🔓-Icon links in abgerundeter emerald-100 Box
- Headline „Noch mehr rausholen?" + Subtext zum § 45a-Booster
- Pfeil → rechts als visueller Klick-Hinweis

### Voraussetzungen (bereits erfüllt)
- `navigate` ist via `useNavigate()` in Zeile 33 schon initialisiert
- Route `/budget-wizard` existiert in `App.tsx` (Zeile 62, mapped auf `WelcomeWizard`)
- Keine neuen Imports nötig

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/components/BudgetBoosterCard.tsx` (nur Zeilen 274–281) |

Keine Migration, kein State, kein neuer Import.
