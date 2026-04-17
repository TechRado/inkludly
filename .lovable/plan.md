

## Plan: Renten-Bonus aus dem Budget-Total entfernen

### Problem
Im Dashboard-Total ("Gesamtwert deiner Entlastung · jährlich") wird der Renten-Bonus (3.600 €) mit eingerechnet. Das ist irreführend, weil:
- Es ist **kein verfügbares Cash/Service-Budget** für Sitter/Entlastung
- Es ist eine **zukünftige Rentenanwartschaft** (Beitragszahlung in deine Rentenkasse)
- Eltern denken sonst, sie hätten 3.600 € mehr zum "Ausgeben"

### Lösung
Renten-Bonus visuell **trennen** vom verfügbaren Budget:

**1. `src/lib/careBudgets2026.ts`**
- `total` neu berechnen: nur `entlastung + vp + umwandlung` (ohne `rente`)
- `rente` bleibt im Breakdown-Objekt erhalten (für separate Anzeige)

**2. `src/components/BudgetBoosterCard.tsx`**
- Hauptzahl zeigt nur noch verfügbares Budget (ohne Rente)
- Zeile "Renten-Bonus" aus der Haupt-Breakdown-Liste rausnehmen
- Stattdessen **separater Block unter dem Total** mit eigener Optik (z. B. kleines Sub-Card mit Sparkles-Icon):
  > "+ {formatEuro(rente)} Renten-Bonus pro Jahr — kein Cash, sondern Beiträge in deine Rentenkasse. [Mehr erfahren →]"
- Link führt zu `/antrag-rentenversicherung`

### Betroffene Dateien
| Datei | Änderung |
|---|---|
| `src/lib/careBudgets2026.ts` | `total` ohne `rente`, Kommentar ergänzen |
| `src/components/BudgetBoosterCard.tsx` | Renten-Zeile aus Liste entfernen, separater Sub-Block darunter |

### Was NICHT geändert wird
- Wizard-Logik, Pflegegrad-Werte, PDF-Generierung, Routing.

