

# Restructuring: Dashboard + Abrechnungs-Cockpit

## Overview
Two changes: (1) Dashboard becomes a simple welcome/home screen, (2) BillingAssistant drops the landing step and shows everything immediately as a single-page cockpit.

## Changes

### 1. Dashboard.tsx — Strip to welcome + upcoming appointments

**Current state:** Eltern get redirected to `/abrechnung` immediately (line 44). The page also has budget cards, info cards, and settings dialogs that duplicate BillingAssistant.

**New state:**
- Remove the redirect to `/abrechnung`
- Remove all budget/financial logic (states, fetch, progress bar, info cards, settings dialog)
- Keep the greeting ("Hallo, [Name]!")
- Add a simple list of upcoming bookings (query `bookings` table where `parent_id = user.id` and `status = 'pending' or 'confirmed'`, ordered by `created_at`)
- Add a CTA button "Einsatz abrechnen" linking to `/abrechnung`
- Keep SitterDashboardView for `fachkraft` role

### 2. BillingAssistant.tsx — Remove landing step, single-page cockpit

**Current state:** Two-step UI (`landing` | `billing`). Landing has info cards, budget, archive. Billing has budget again, child selector, bookings, filters, PDF generation.

**New state:** Remove `step` state entirely. Render one continuous page:

```text
┌─────────────────────────────────┐
│ Header: "Abrechnungstool"      │
├─────────────────────────────────┤
│ Budget-Karte (prominent)       │
│  Restbudget + Progress bar     │
│  ⚙ Zahnrad → External dialog  │
│  App: X € | Extern: Y €       │
├─────────────────────────────────┤
│ Info-Boxen (2 Spalten)         │
│ [Verhinderungspflege ⓘ]       │
│ [Budget-Boost ⓘ]              │
├─────────────────────────────────┤
│ [Einsatz abrechnen] Button     │
│  → scrolls/expands to form     │
├─────────────────────────────────┤
│ Child Selector (if multiple)   │
│ Validation hints               │
│ Buchungen Section              │
│ Archiv Section                 │
└─────────────────────────────────┘
```

**Specific code changes:**
- Remove `useState<"landing" | "billing">` and all `step`/`setStep` references
- Remove the `if (step === "landing")` block entirely
- Remove the "Zurück" button from billing step
- Merge the single remaining render: Header → Budget Card → Info Cards (with ⓘ dialogs) → "Einsatz abrechnen" button (scrolls to bookings section) → Child selector → Validation → Bookings → Archive
- Keep all existing dialogs (info VHP, info KZP, budget settings, success modal)
- The "Einsatz abrechnen" button scrolls to the bookings/form section using a ref + `scrollIntoView`

### Files modified
- `src/pages/Dashboard.tsx` — Gut + rewrite as simple welcome page
- `src/pages/BillingAssistant.tsx` — Remove step logic, flatten into single cockpit view

