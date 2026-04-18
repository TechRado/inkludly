
Straightforward 3-file edit, no ambiguity. Quick plan:

## Plan: Pflegegrad-abhängige "Optimiert"-Schwelle

### `src/lib/careBudgets2026.ts`
1. Neue exportierte Konstante `OPTIMIZED_THRESHOLD: Record<Pflegegrad, number>` direkt unter `CARE_BUDGETS_2026` (alle 4 Pflegegrade auf 3354 = Entlastung 1.500 + VP 1.854).
2. Feld `optimizedThreshold: number` zum `BudgetBreakdown` Interface ergänzen.
3. Im `return` von `calculateBudget` `optimizedThreshold: OPTIMIZED_THRESHOLD[pg]` hinzufügen.

### `src/components/BudgetBoosterCard.tsx`
4. `const isOptimized = breakdown.total >= 1500;` → `breakdown.total >= breakdown.optimizedThreshold`.
5. PillarInfo „3. Ungenutztes Gold" → „3. Pflegedienst-Booster" mit neuer Beschreibung (§ 45a SGB XI).

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/lib/careBudgets2026.ts` |
| edit | `src/components/BudgetBoosterCard.tsx` |

Keine Migration, keine neuen Komponenten, keine Breaking Changes.
