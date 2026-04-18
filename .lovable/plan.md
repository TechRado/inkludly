

## Plan: Sitter-Budget im Abrechnungs-Center mit § 42a SGB XI synchronisieren

### Problem
Auf dem Home-Screen zeigt die `BudgetBoosterCard` korrekt **3.539 €** (Gemeinsamer Jahresbetrag § 42a SGB XI). Im Abrechnungs-Center (`/abrechnung`) wird das Budget aber noch mit alten Konstanten berechnet:
- `BUDGET_BASE = 1.612 €` (alte VP-Grenze)  
- `BUDGET_BOOST = 887 €` (alter KZP-Transfer 50%)  
- → max. **2.499 €** statt **3.539 €**

Außerdem enthält das generierte PDF noch einen Kombinationsantrag-Text mit „50 % Kurzzeitpflege", der mit § 42a obsolet ist.

### Lösung – eine zentrale Logik

Beide Screens sollen aus **derselben Quelle** lesen: `GEMEINSAMER_JAHRESBETRAG` aus `src/lib/careBudgets2026.ts`. `plans_verhinderungspflege` aus dem Wizard signalisiert, ob der Topf bereits teilweise genutzt wurde (50%-Schätzung wie im BudgetBoosterCard) — gleiche Logik wie zentral in `calculateBudget()`.

### Datei 1: `src/pages/BillingAssistant.tsx`

**A) Konstanten entfernen (Zeilen 58–59):**
- `BUDGET_BASE` und `BUDGET_BOOST` löschen
- Stattdessen `GEMEINSAMER_JAHRESBETRAG` und `calculateBudget` aus `@/lib/careBudgets2026` importieren

**B) Budget-Berechnung (Zeilen 1010–1015):**  
Ersetzen durch:
```ts
const breakdown = calculateBudget(profile ?? {});
const budgetMax = breakdown.vp; // identisch zur BudgetBoosterCard
const budgetUsed = allYearTotal + externalExpenses;
const budgetPercent = Math.min((budgetUsed / budgetMax) * 100, 100);
const budgetRemaining = Math.max(0, budgetMax - budgetUsed);
```
→ Wenn Eltern im Wizard `plans_verhinderungspflege = true` angegeben haben, zeigt das Abrechnungs-Center denselben Restwert wie die Home-Card.

**C) PDF-Boost-Text (Zeilen 1202–1212):**  
Den veralteten Kombinations-Antrag-Text ersetzen durch einen § 42a-konformen Hinweis:
> „Die Abrechnung erfolgt aus dem gemeinsamen Jahresbetrag gemäß § 42a SGB XI (3.539 €/Jahr), der Verhinderungs- und Kurzzeitpflege flexibel zusammenführt."  

Bedingung `if (profile?.budget_boost_active)` bleibt — der Text wird nur angepasst.

**D) UI-Texte rund um die Budget-Anzeige:**  
Suche im File nach „1.612", „887" oder „Boost" Tooltips/Labels und passe sie an, damit der Nutzer den § 42a-Kontext sieht (kurzer Hinweis „Gemeinsamer Jahresbetrag § 42a SGB XI").

### Datei 2: keine Änderungen an `careBudgets2026.ts` oder `BudgetBoosterCard.tsx`

Die Single-Source-of-Truth ist bereits `calculateBudget()`. Beide Screens konsumieren ab jetzt denselben Wert.

### Akzeptanzkriterien
- Budget-Max im Abrechnungs-Center = `breakdown.vp` (3.539 € voll oder 1.770 € bei teilgenutzt)  
- Wert ist identisch zur Anzeige auf Home (BudgetBoosterCard, Zeile „Verhinderungspflege")  
- PDF erwähnt § 42a SGB XI statt veraltetem 50%-KZP-Transfer  
- Keine Migration, keine DB-Änderung

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/pages/BillingAssistant.tsx` |

