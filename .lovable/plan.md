
## Plan: § 42a SGB XI – Gemeinsamer Jahresbetrag (3.539 €) integrieren

Ab 01.07.2025 sind Verhinderungspflege (1.854 €) und Kurzzeitpflege (1.032 €) zu einem **gemeinsamen Jahresbetrag von 3.539 €** zusammengeführt. Wizard, Booster-Card und Berechnungslogik anpassen — Kurzzeit-Transfer-Step entfällt komplett.

### Datei 1: `src/lib/careBudgets2026.ts`
- Neue Konstante `GEMEINSAMER_JAHRESBETRAG = 3539` einführen
- Legacy-Konstanten (`VERHINDERUNGSPFLEGE_YEARLY`, `KURZZEITPFLEGE_TRANSFER`) bleiben für DB-Kompatibilität, `VP_MAX_YEARLY` zeigt jetzt auf den gemeinsamen Betrag
- `calculateBudget()`: VP-Berechnung nutzt nur noch `GEMEINSAMER_JAHRESBETRAG` (mit 50%-Abschlag wenn `plans_verhinderungspflege === true`). `knows_kurzzeitpflege_transfer` wird nicht mehr ausgewertet

### Datei 2: `src/pages/WelcomeWizard.tsx`
- Import um `GEMEINSAMER_JAHRESBETRAG` und `ENTLASTUNGSBETRAG_MONTHLY` erweitern
- `StepId`-Typ und `stepOrder`-Array: `"kurzzeit"` entfernen → Wizard hat jetzt **7 Steps statt 8**
- Kompletten `kurzzeit` StepCard-Block löschen (Sitter-Bonus 1.032 €)
- VP-StepCard: Subtitle dynamisch auf `${formatEuro(GEMEINSAMER_JAHRESBETRAG)}` mit § 42a-Hinweis
- PG-Karten in care_level-Step: `jahresbudget = GEMEINSAMER_JAHRESBETRAG + (ENTLASTUNGSBETRAG_MONTHLY * 12)` → 5.039 €
- `WizardAnswers.knows_kurzzeitpflege_transfer` **bleibt im Interface** (DB-Kompatibilität)

### Datei 3: `src/components/BudgetBoosterCard.tsx`
- Import um `GEMEINSAMER_JAHRESBETRAG` erweitern
- Kombi-Zeile (grüne Box mit VP + KZP-Breakdown) ersetzen durch eine schlanke „Dein Sitter-Budget 🎯"-Box, die `breakdown.vp` als Hauptwert + § 42a-Hinweis zeigt
- Warn-Hinweis wenn `breakdown.vp < GEMEINSAMER_JAHRESBETRAG` (= bereits teilweise genutzt)
- RowWithInfo „Verhinderungspflege" auf neuen § 42a-Wortlaut updaten

### Verifizierungs-Checkliste nach Implementierung
- Wizard hat 7 Steps, kein „Kurzzeitpflege-Transfer"
- Keine sichtbaren Beträge mehr: 887 €, 1.032 €, 2.886 €
- Maximales Jahres-Budget überall: **5.039 €** (3.539 € Sitter + 1.500 € Entlastung)
- DB-Schema, SubmitConfirmationModal und PDF-Generierung unverändert

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/lib/careBudgets2026.ts` |
| edit | `src/pages/WelcomeWizard.tsx` |
| edit | `src/components/BudgetBoosterCard.tsx` |

Keine Migration, keine neuen Routen, keine Schema-Änderungen.
