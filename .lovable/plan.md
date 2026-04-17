

# Budget-Booster: Onboarding Wizard + Dashboard Widget

## Übersicht
Mehrstufiger Wizard erfasst Pflegesituation, berechnet versteckte Budgets (2026er Daten), speichert in `profiles`. Dashboard-Widget zeigt Ergebnisse mit interaktivem Slider.

## 1. Datenbank-Migration

Neue Spalten in `profiles` (es gibt keine `parent_profiles`-Tabelle):
```sql
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS wizard_completed boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS uses_entlastungsbetrag text DEFAULT 'no';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS plans_verhinderungspflege boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS knows_kurzzeitpflege_transfer boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS uses_pflegedienst boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS smart_trade_willing boolean DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS works_under_30h boolean DEFAULT false;
```

`care_level`, `budget_boost_active`, `external_spent` existieren bereits.

## 2. Neue Dateien

### `src/lib/careBudgets2026.ts`
Konstanten-Objekt PG 2-5 mit Pflegegeld, Sachleistung, 40%-Umwandlung, VP (1.612€ + 887€ Kurzzeitpflege = 2.499€), Entlastungsbetrag 125€/Monat. Berechnungsfunktionen für Total Value.

### `src/components/WelcomeWizard.tsx`
7 Steps mit framer-motion AnimatePresence:
1. Pflegegrad (PG 2-5, große Karten)
2. Entlastungsbetrag 125€/Monat — Ja/Teilweise/Nein
3. Verhinderungspflege geplant — Ja/Nein
4. Kurzzeitpflege-Transfer 887€ bekannt — Ja/Nein
5. Pflegedienst — Ja/Nein
6. Smart-Trade ~100€ Cash → ~250€ Sachleistung — Ja/Nein
7. Arbeit <30h/Woche — Ja/Nein

Celebration-Overlays mit `canvas-confetti` bei Trigger-Bedingungen:
| Bedingung | Nachricht |
|---|---|
| works_under_30h = true | "Bäm! Deine Rente wird mitbezahlt!" |
| uses_pflegedienst = false | "Budget-Hack freigeschaltet! ~572€ monatlich gefunden." (je PG) |
| knows_kurzzeitpflege_transfer = false | "Sitter-Budget auf Max! 2.499€ jährlich." |
| uses_entlastungsbetrag = no | "1.500€ pro Jahr gesichert!" |

Am Ende: Speicherung in `profiles`, Redirect zum Dashboard.

### `src/components/BudgetBoosterCard.tsx`
Dashboard-Widget:
- Mint-to-Sky-Blue Gradient (`from-emerald-50 to-sky-50`)
- Animierter "Total Value Found" Counter
- Slider für Cash ↔ Sachleistung Trade-off
- CTAs: "Antrag für Rentenbeiträge generieren", "Check aktualisieren"

## 3. Integration

### `src/pages/Dashboard.tsx`
- `<BudgetBoosterCard />` nach dem Greeting einfügen (nur für Eltern)
- Falls `wizard_completed === false`: CTA "Budget-Check starten" → `/budget-wizard`

### `src/App.tsx`
- Route `/budget-wizard` → WelcomeWizard

## 4. NPM-Paket
- `canvas-confetti` für Celebration Moments

## Betroffene Dateien
| Datei | Aktion |
|---|---|
| DB Migration | 7 neue Spalten in `profiles` |
| `src/lib/careBudgets2026.ts` | Neu |
| `src/components/WelcomeWizard.tsx` | Neu |
| `src/components/BudgetBoosterCard.tsx` | Neu |
| `src/pages/Dashboard.tsx` | BudgetBoosterCard + Wizard-CTA |
| `src/App.tsx` | Route `/budget-wizard` |

