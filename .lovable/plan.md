
## Plan: Pflegedienst- und 40%-Umwandlung-Logik aus Wizard & Booster entfernen

inkludly ist eine Plattform für gut ausgebildete Babysitter — kein Pflegedienst-Tool. Die §-45a-Umwandlung und alle Pflegedienst-Fragen werden aus der UI entfernt. DB-Felder bleiben unangetastet (Kompatibilität).

### Datei 1: `src/components/WelcomeWizard.tsx`
- **`StepId`-Typ:** `"pflegedienst"` und `"pflegedienst_amount"` entfernen
- **`stepOrder`:** Diese beiden Steps streichen → Wizard hat danach **5 Steps** (care_level, entlastung, vp, smart_trade, rente)
- **`showPflegedienstAmountStep`-Variable:** entfernen
- **Beide StepCard-Blöcke** (`currentStepId === "pflegedienst"` und `"pflegedienst_amount"`) komplett löschen
- **`PflegedienstAmountInput`-Helper-Komponente** (Zeilen 480–540) löschen — wird nirgends mehr verwendet
- **`handleFinish`:** `uses_pflegedienst` und `pflegedienst_sachleistung_monthly` immer auf `false`/`0` setzen statt aus Antworten zu lesen
- **„Kombinationsleistung"-Hinweis** im Final-CTA-Block (Zeilen 356–362) entfernen — kann ohne Pflegedienst nicht mehr aktiv sein

**Frage „Smart Trade" (100 € → 250 €):** Diese Frage basiert technisch ebenfalls auf § 45a-Umwandlung über einen Pflegedienst. Ohne Pflegedienst funktioniert der Hebel nicht. → **Ich entferne den Step ebenfalls** (kann sonst falsche Erwartungen wecken). Wizard hat dann **4 Steps**: care_level, entlastung, vp, rente.

### Datei 2: `src/components/BudgetBoosterCard.tsx`
- **`PillarInfo` „3. Pflegedienst-Booster"** im Hilfe-Dialog (Zeilen 161–165) entfernen — nur noch 2 Säulen
- **„Kombinationsleistung-Hinweis"-Box** (Zeilen 196–205) entfernen
- **`RowWithInfo` „Pflegedienst-Booster (§ 45a)"** (Zeilen 284–290) entfernen
- **„Noch mehr rausholen?"-Block** mit Pflegedienst-Hinweis (Zeilen 293–311) komplett entfernen
- **„Kein Sitter-Booster möglich"-Error-State** (Zeilen 314–330) entfernen — kann ohne Pflegedienst nicht mehr eintreten; behalte nur den `else`-Zweig (Sitter-Hebel-Slider)
- **Sitter-Hebel-Slider (100 € → 250 €):** Da dieser ebenfalls auf der § 45a-Umwandlung basiert (Pflegegeld → zusätzliche Sitter-Hilfe via Pflegedienst), wird die ganze `<div className="p-5 rounded-2xl bg-white/70 backdrop-blur shadow-inner">`-Box (Zeilen 332–397) entfernt. Inkl. `tradePercent`-State, `traded`-/`cashRemaining`-/`serviceGain`-Variablen, `Slider`-Import.

### Datei 3: `src/lib/careBudgets2026.ts`
- **`calculateBudget()`:** Pflegedienst-/Umwandlungs-Logik entfernen
  - `umwandlung` immer = `0`
  - `combinationActive` immer = `false`
  - `noBoosterRoom` immer = `false`
  - `pflegegeldMonthly` = `pflegegeldFullMonthly` (kein Abschlag mehr durch Sachleistung)
  - `sachleistungUsedMonthly` immer = `0`, `sachleistungRemainingMonthly` = volle Sachleistung
  - `total` = `entlastung + vp` (ohne `umwandlung`)
- **`WizardAnswers`-Interface:** `uses_pflegedienst`, `pflegedienst_sachleistung_monthly`, `smart_trade_willing` bleiben drin (DB-Kompatibilität, werden nur ignoriert)
- **`OPTIMIZED_THRESHOLD`** ggf. anpassen — aktuell `3354` (Entlastung 1500 + alte VP 1854). Neuer realistischer Max-Wert: `5039` (Entlastung 1500 + § 42a 3539). Setze Threshold auf `5039` für alle PG.

### Folge-Effekte (geprüft)
- `Dashboard.tsx`: nutzt `BudgetBoosterCard` über `profile`-Prop — keine Änderung nötig
- `supabase/types.ts`: DB-Spalten bleiben, werden nur nicht mehr gefüllt → keine Migration
- `SubmitConfirmationModal`, PDF-Generierung: nicht betroffen

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/lib/careBudgets2026.ts` |
| edit | `src/components/WelcomeWizard.tsx` |
| edit | `src/components/BudgetBoosterCard.tsx` |

Keine Migration, keine Schema-Änderung.
