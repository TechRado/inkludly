
Quick plan – 2 simple text/JSX edits.

## FIX 1 — `src/components/BudgetBoosterCard.tsx`
Replace the existing Renten-Bonus button (currently rendered when `breakdown.rente > 0`) with the new info-card variant that:
- Renders only when `breakdown.rente === 1` (boolean-flag semantik)
- Zeigt "✓ Rentenversicherungsanspruch vorhanden" + Sparkles-Icon
- Linkt auf `/antrag-rentenversicherung`
- Keine Euro-Summe mehr im Text

## FIX 2 — `src/pages/PensionApplicationView.tsx` (Route `/antrag-rentenversicherung`)
1. Im Hero-Box den Satz „Das kann deine spätere Rente um mehrere hundert Euro pro Monat erhöhen." ersetzen durch die neue, vorsichtigere Formulierung mit "Rentenpunkten".
2. Direkt unter dem Heading-Block (nach „Formular-Monster V0060"-Absatz) eine **Disclaimer-Box** ergänzen — sofern noch nicht vorhanden — mit Hinweis, dass die tatsächliche Rentensteigerung von Pflegegrad, Stundenumfang und Dauer abhängt und keine garantierte Summe darstellt.

## Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/components/BudgetBoosterCard.tsx` |
| edit | `src/pages/PensionApplicationView.tsx` |

Keine Migration, keine neuen Imports außer ggf. `Sparkles` in BudgetBoosterCard (falls nicht schon importiert — prüfe ich beim Edit).
