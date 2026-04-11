

## Plan: Budget-Initialisierung & Zahlungs-Tracker im BillingAssistant

### DB-Migration

```sql
ALTER TABLE billing_history ADD COLUMN IF NOT EXISTS is_paid boolean DEFAULT false;
```

### Aenderungen in `BillingAssistant.tsx` (nur ParentView)

**1. Budget-Initialisierung mit externen Ausgaben**

- Neuer State: `externalExpenses` (number), initialisiert aus `profile.external_spent`
- `showBudgetSettings` (boolean) fuer Popover
- Import `Settings` (lucide-react) hinzufuegen
- Neben "Jahresbudget" Ueberschrift ein Settings-Icon platzieren
- Bei Klick: Popover mit Input "Bisher extern abgerechnet (EUR)"
- Aenderung speichert sofort nach `profiles.external_spent` via Supabase update
- Budget-Berechnung aendern: `budgetUsed = allYearTotal + externalExpenses`

**2. Budget-Legende**

- Unter dem Verbraucht-Text eine Legende einfuegen: `App: X € | Extern: Y €`

**3. Zahlungs-Tracker im Archiv**

- `BillingRecord` Interface erweitern: `is_paid?: boolean`
- Lokaler State `paidRecords` (Set<string>) fuer optimistisches UI
- Jedem Archiv-Eintrag einen Button "Geld erhalten?" hinzufuegen
  - Standard: `bg-slate-100 text-slate-600`, dezent
  - Nach Klick: Supabase update `billing_history.is_paid = true`, dann gruene Badge `bg-emerald-500 text-white` mit CheckCircle-Icon und Text "Bezahlt"
- Design: `rounded-[2.5rem]`, `border-[3px]` wo passend

**4. Fetch-Anpassung**

- `billing_history` Select um `is_paid` erweitern
- `externalExpenses` aus `profile.external_spent` beim Laden setzen

### Dateien

| Datei | Aenderung |
|-------|-----------|
| DB-Migration | `billing_history.is_paid` |
| `BillingAssistant.tsx` | Budget-Settings Popover, budgetUsed-Logik, Legende, Zahlungs-Tracker |

