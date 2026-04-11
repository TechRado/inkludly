

# Dashboard UI-Merge & Optimization

## Current State
The Dashboard (`src/pages/Dashboard.tsx`) already contains the budget card, info cards grid, and CTA button matching the 22.56.19 design. The screenshot confirms it's rendering on `/dashboard` but the budget data is loading (spinner visible). The structure is correct.

## Changes Needed

### 1. Info Card Text Update (Dashboard.tsx)
Match the longer, more detailed text from screenshot 22.56.19:
- **Left card (Verhinderungspflege):** Add "Anspruch ab Pflegegrad 2, wenn die Pflege seit 6 Monaten besteht." to the existing text.
- **Right card (Budget-Boost):** Change to "Nutze ungenutzte Mittel der Kurzzeitpflege (§ 42 SGB XI) für bis zu 887 € extra. Der Antragstext wird automatisch im PDF ergänzt."

### 2. Info Dialog Text Update (Dashboard.tsx)
Update the Verhinderungspflege dialog description to include the user's exact wording: "Anspruch besteht ab Pflegegrad 2, sobald die Pflege seit mindestens 6 Monaten in häuslicher Umgebung erfolgt."

### 3. Workflow: Skip Redundant BillingAssistant Overview (BillingAssistant.tsx)
The BillingAssistant currently shows its own budget overview as a first step. Since the Dashboard now displays all budget info, add a URL parameter (e.g., `/abrechnung?direct=1`) or remove/collapse the budget section in BillingAssistant so users land directly on the booking/Sitter selection step.

### 4. Budget Loading Resilience (Dashboard.tsx)
Add a timeout/fallback so the budget card doesn't stay in a loading state indefinitely if the query fails or the user has no bookings. Show "0,00 €" as default after 3 seconds.

## Files to Edit
- `src/pages/Dashboard.tsx` — text updates, loading fallback
- `src/pages/BillingAssistant.tsx` — skip/collapse redundant budget overview when navigating from Dashboard

