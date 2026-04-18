
## Plan: V0060-Seite – „Das Ziel"-Box mit PG-Tabelle ersetzen + Versand-Disclaimer

Datei: `src/pages/PensionApplicationView.tsx` (Route `/antrag-rentenversicherung`).

### Änderung 1 — „Das Ziel"-Box neu strukturieren
In der Hero-Card den bestehenden Text-Absatz innerhalb der `bg-white/80`-Box („Die Pflegekasse deines Kindes zahlt für dich Rentenbeiträge…") durch den neuen Block ersetzen:
- Einleitungssatz („Der Staat tut so, als ob du …")
- Tabelle mit 4 Zeilen (PG 2–5) inkl. Als-ob-Gehalt, Beitrag der Kasse, resultierende Rente/Monat pro Pflegejahr
- Footnote-Text mit Beispielrechnung (5 J. PG 3 = +70 €) + Quelle BMG 2026

Header „Das Ziel" mit `Target`-Icon bleibt unverändert.

### Änderung 2 — Versand-Disclaimer ergänzen
Direkt **unterhalb** der „Das Ziel"-Box (also nach `</div>` der weißen Box, innerhalb der Hero-Card) eine neue amber-Box einfügen mit dem Hinweis, dass das V0060 per Post an die DRV geschickt werden muss (keine digitale Einreichung).

Der bisherige amber-Hinweis weiter unten („Hinweis: Die tatsächliche Rentensteigerung hängt von Pflegegrad …") **bleibt erhalten** — er adressiert ein anderes Thema (Unverbindlichkeit der Berechnung).

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/pages/PensionApplicationView.tsx` |

Keine neuen Imports, keine Migration, kein State-Change.
