

## Status: Bereits vollständig umgesetzt ✅

Diese Aufgabe wurde im vorherigen Schritt komplett implementiert. Eine schnelle Verifikation zeigt:

| Anforderung | Status | Datei |
|---|---|---|
| Route `/antrag-rentenversicherung` | ✅ | `src/App.tsx` (Zeile 44) |
| Button-Link korrigiert | ✅ | `src/components/BudgetBoosterCard.tsx` |
| `PensionApplicationView.tsx` | ✅ | `src/pages/PensionApplicationView.tsx` |
| V0060-PDF mit `pdf-lib` | ✅ | `src/lib/generatePensionApplication.ts` (`buildFormPage`) |
| Anschreiben (CFO-Move) | ✅ | `src/lib/generatePensionApplication.ts` (`buildLetterPage`) |
| RV-Nr + Startdatum speichern | ✅ | Spalten `rv_number`, `care_start_date` in `profiles` |
| Success-Checkmark Dashboard | ✅ | `pension_application_generated_at` in `profiles` |
| Insider-Humor Texte | ✅ | "Formular-Monster", "Beam-Logic", "Trade-Off" |

## Hinweis zur aktuellen Route
Du befindest dich gerade auf `/antrag-verhinderungspflege` — das ist eine **andere** Seite (Verhinderungspflege-Antrag, separater Flow). Der neue Rentenantrag liegt auf `/antrag-rentenversicherung` und ist über den "Rentenantrag"-Button im Dashboard (`BudgetBoosterCard`) erreichbar.

## Mögliche nächste Schritte (falls Verbesserungen gewünscht)

Falls du etwas spezifisches anpassen möchtest, hier sinnvolle Optionen:

1. **Visuelle QA des PDFs** — Test-Generierung + Konvertierung zu Bild, um Layout-Probleme (Überlappungen, Abschneiden) zu finden und ggf. zu fixen.
2. **Auto-Prefill** — RV-Nummer und Startdatum aus `profiles` beim erneuten Öffnen vorausfüllen (falls noch nicht passiert).
3. **PDF-Speicherung im Storage** — Optional in Bucket `pension-applications` ablegen mit History-Liste.
4. **Validation-Härten** — RV-Nummer Format-Check (12-stellig: `12 345678 A 901`) via Regex in zod-Schema.

Sag mir, welche dieser Optionen ich umsetzen soll — oder ob es ein konkretes Problem gibt (z. B. Button funktioniert nicht, PDF sieht falsch aus, Daten werden nicht gespeichert).

