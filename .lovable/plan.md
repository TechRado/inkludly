
## Plan: § 42a SGB XI Info-Badge + PDF-Anpassung

### 1. Info-Badge im Dashboard
Datei: `src/pages/Dashboard.tsx`

Direkt unter dem Greeting (Zeile 244) und über der `BudgetBoosterCard` einen kleinen, dezenten Info-Badge mit `HoverCard` (mobile-friendly, da Tooltip auf Touch nicht funktioniert) einfügen:

- Pill-förmiger Badge: `rounded-full bg-emerald-50 border border-emerald-100 px-3 py-1.5`
- Inhalt: `ℹ️ Neu ab 01.07.2025: § 42a SGB XI`
- Beim Tap/Hover öffnet sich `HoverCardContent` mit:
  - Headline: „Verhinderungs- und Kurzzeitpflege zusammengeführt"
  - Erklärung: „Seit 01.07.2025 gibt es einen gemeinsamen Jahresbetrag von **3.539 €** (§ 42a SGB XI). Du kannst frei wählen, wie du diesen Topf für Sitter, Ersatzpflege oder Kurzzeitpflege einsetzt — kein Transfer mehr nötig."
  - Quelle/Hinweis: „Unverbindliche Information. inkludly bietet keine Rechtsberatung."
- Nur sichtbar für Eltern-Rolle (steht ohnehin im Eltern-Branch)
- Imports: `HoverCard, HoverCardTrigger, HoverCardContent` aus `@/components/ui/hover-card`, `Info` Icon aus `lucide-react`

### 2. PDF-Anpassung Verhinderungspflegeantrag
Datei: `src/lib/generateVerhinderungspflegeAntrag.ts`

**Änderung A — Untertitel (Zeile 81):**
- Statt nur „gemäß § 39 SGB XI" → „gemäß § 39 i. V. m. § 42a SGB XI (Gemeinsamer Jahresbetrag)"

**Änderung B — Hinweis-Box unter Sektion 4 (Zeilen 175–179):**
Aktueller Text:
> „Hinweis: Der Höchstbetrag für Verhinderungspflege beträgt 1.612 € pro Kalenderjahr. Nicht verbrauchte Mittel der Kurzzeitpflege (max. 806 €) können zusätzlich genutzt werden."

Ersetzen durch:
> „Hinweis: Seit 01.07.2025 (§ 42a SGB XI) gilt ein gemeinsamer Jahresbetrag von 3.539 € für Verhinderungs- und Kurzzeitpflege. Beide Leistungen werden aus einem flexiblen Topf finanziert — ein separater Transfer entfällt."

Konstante `GEMEINSAMER_JAHRESBETRAG` aus `@/lib/careBudgets2026` importieren und im Text dynamisch einsetzen (`formatEuro`-Light, oder hartkodiert als Fallback). Da das PDF-Lib keinen `formatEuro`-Helfer braucht, einfach String-Interpolation: `${GEMEINSAMER_JAHRESBETRAG.toLocaleString("de-DE")} €`.

### Geänderte Dateien
| Typ | Datei |
|---|---|
| edit | `src/pages/Dashboard.tsx` (Badge + HoverCard einfügen) |
| edit | `src/lib/generateVerhinderungspflegeAntrag.ts` (Untertitel + Hinweis-Box) |

Keine Migration, keine neuen Routen, keine Schema-Änderungen.
