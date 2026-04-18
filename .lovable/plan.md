
## Plan: PG-Tabelle auf relevanten Pflegegrad reduzieren

Datei: `src/pages/PensionApplicationView.tsx` — innerhalb der „Das Ziel"-Box.

### Änderung
Statt alle 4 Pflegegrade (PG 2–5) untereinander anzuzeigen, nur **eine einzige Zeile** rendern: nämlich die, die zum `care_level` des aktuell ausgewählten Kindes passt.

### Logik
- `selectedChild = children.find(c => c.id === childId)` (existiert bereits in der Map-Funktion)
- Aus dem 4-Zeilen-Array via `.find(row => row.pg === selectedChild?.care_level)` die passende Zeile herausziehen
- Fallbacks:
  - **Kein Kind ausgewählt** oder **kein Pflegegrad gesetzt** → kleine Hinweis-Box: „Wähle oben dein Kind aus, um deine persönliche Renten-Schätzung zu sehen."
  - **Pflegegrad 1** (kein Anspruch) → Hinweis: „Bei PG 1 zahlt die Pflegekasse keine Rentenbeiträge."

### Visuelles Resultat
- Eine prominente, hervorgehobene Karte mit „Dein Kind"-Badge statt 4 Zeilen
- Beispielrechnungs-Footer wird dynamisch angepasst: statt fixem „5 Jahre PG 3 = +70 €" → Beispiel mit dem tatsächlichen PG des Kindes (5 × Rente/Jahr)
- Versand-Disclaimer (amber-Box) bleibt unverändert

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/pages/PensionApplicationView.tsx` (nur die `.map()`-Sektion + Footer-Text in der „Das Ziel"-Box) |

Keine neuen Imports, keine Migration, kein State-Change.
