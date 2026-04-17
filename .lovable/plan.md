

## Plan: Legal Safety + § 38 Kombinationsleistung Engine

### Ziel
1. Rechtssichere Sprache ("Simulation, keine Beratung") + Disclaimer
2. Mathematisch korrekte Kombinationsleistung (§ 38 SGB XI): Pflegedienst-Sachleistung verbraucht Sachleistungs-Topf → kürzt anteilig Pflegegeld → reduziert verfügbares 40%-Umwandlungs-Budget
3. Transparente UI: Slider zeigt Cash↓ wenn Service↑, ehrliche Fehlermeldung wenn kein Spielraum

---

### 1. `src/lib/careBudgets2026.ts` — Engine erweitern

**Neuer Wizard-Input:**
```ts
pflegedienst_sachleistung_monthly?: number; // € pro Monat, default 0
```

**Neue Berechnungslogik in `calculateBudget`:**
```text
sachleistungUsed = min(pflegedienst_monthly, budget.sachleistung)
sachleistungQuote = sachleistungUsed / budget.sachleistung   // 0..1
pflegegeldRemaining = budget.pflegegeld * (1 - sachleistungQuote)  // § 38
sachleistungRemaining = budget.sachleistung - sachleistungUsed
maxUmwandlungMonthly = sachleistungRemaining * 0.4            // § 45a auf Restbudget
umwandlungYearly = maxUmwandlungMonthly * 12
```

**Neue Felder in `BudgetBreakdown`:**
- `pflegegeldMonthly` (gekürzt)
- `sachleistungRemainingMonthly`
- `combinationActive: boolean`
- `noBoosterRoom: boolean` (true wenn `umwandlungYearly === 0` weil voll verbraucht)

**Wording:** Kommentar "Mögliches Potenzial / Voraussichtlicher Anspruch" — Funktionsbenennung bleibt.

---

### 2. `WelcomeWizard.tsx` — Neuer Folgefrage-Schritt + Disclaimer

**Schritt 4 erweitern:** Wenn `uses_pflegedienst === true` → zeige Folge-Eingabe (Number Input mit Schnellauswahl-Chips: 0, 200, 400, 600, 800, 1000+ €):
> "Wie hoch ist dein monatlicher Sachleistungs-Wert vom Pflegedienst?"
> Hinweis-Box: "ℹ️ Das wird auf dein Pflegegeld angerechnet (Kombinationsleistung § 38)."

**Disclaimer-Banner** (oben im Wizard, sticky):
> "🔒 Unverbindliche Simulation auf Basis deiner Angaben. Die finale Prüfung obliegt deiner Pflegekasse. inkludly bietet keine Rechtsberatung."

**Final-CTA Wording:**
- "Dein Booster-Total" → "Dein voraussichtliches Potenzial"
- Speichere `pflegedienst_sachleistung_monthly` ins Profil

---

### 3. `BudgetBoosterCard.tsx` — Transparenz-UI

**a) Disclaimer-Footer** (klein, dezent unter Hero-Zahl):
> "Unverbindliche Simulation. Finale Entscheidung deiner Pflegekasse. Keine Rechtsberatung."

**b) Wording-Update:**
- "Gesamtwert deiner Entlastung" → "Voraussichtliches Jahres-Potenzial"
- Hero-Badge: "Optimiert" / "Potenzial" bleibt

**c) Kombi-Hinweis** (wenn `combinationActive`):
> Amber-Box: "⚠️ Dein Pflegedienst (X €/Mon) reduziert dein Bar-Pflegegeld auf Y € (Kombinationsleistung § 38 SGB XI)."

**d) Sitter-Hebel-Slider neu verdrahten:**
- Slider-Max = `pflegegeldRemaining` (nicht mehr volles Pflegegeld)
- Linker Balken "Pflegegeld" zeigt `pflegegeldRemaining - traded` und schrumpft live
- Rechter Balken "Sitter-Hilfe" zeigt `serviceGain` und wächst
- Visualisierung: zwei gegenläufige horizontale Balken mit Prozent-Anteil

**e) Error-State** (wenn `noBoosterRoom`):
> Rote/Amber Info-Karte ersetzt den Slider:
> "🚫 Dein aktuelles Setup schöpft die Sachleistungen bereits voll aus. Momentan ist kein zusätzlicher Sitter-Booster möglich."
> Plus: "Tipp: Reduzierst du den Pflegedienst um X €, schaltest du Y € Sitter-Budget frei."

---

### 4. Datenbank — neue Profil-Spalte

Migration: `profiles.pflegedienst_sachleistung_monthly numeric default 0` (nullable).

---

### Geänderte/neue Dateien

| Datei | Änderung |
|---|---|
| `src/lib/careBudgets2026.ts` | § 38-Logik, neue Breakdown-Felder, Helper `calculateCombination()` |
| `src/components/WelcomeWizard.tsx` | Disclaimer-Banner, Sachleistungs-Input bei Pflegedienst=Ja, Wording |
| `src/components/BudgetBoosterCard.tsx` | Wording, Kombi-Hinweis, Slider-Verdrahtung, Error-State, Disclaimer |
| `supabase/migrations/<ts>_add_pflegedienst_value.sql` | Neue Spalte |
| `src/integrations/supabase/types.ts` | Auto-regeneriert |

Keine neuen UI-Components, kein Breaking Change für bestehende Profile (default 0 = altes Verhalten bleibt für Nutzer ohne Pflegedienst).

