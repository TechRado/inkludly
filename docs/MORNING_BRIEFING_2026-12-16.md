# inkludly — Morgen-Briefing (16.12.2026)

Branch: `fix/billing-integrity-and-privacy`  
Repo: `/Users/alexanderradowski/inkludly`

## Umgesetzt

### Sicherheit / Abrechnung
1. Migration `20261215230000_billing_integrity_guards.sql`
   - Trigger: Spalten-Guard + Dual-Confirm Handshake auf bookings/manual_trackings
   - RPC `submit_billing` (serverseitige Beträge, atomar)
   - `get_sitter_billing_info` nur bei confirmed/completed
2. Migration `20261215234500_cancel_billing_soft.sql`
   - Soft-Storno: `cancelled_at`, RPC `cancel_billing`, Audit-Log
   - Hard-DELETE-Policies für Eltern entfernt
3. Client: Start/Ende nur eigene Spalten; Dialog nutzt `submit_billing`; Storno nutzt `cancel_billing`
4. Europe/Berlin Datumsfix + Krankenkassen-Fallback-Bugfix
5. Sitter PII at-rest: `tax_id`, `phone`, `email`, `birth_date` verschlüsselt (Adresse vorerst Klartext für PDF)

## Was DU tun musst (kritisch)
1. Beide Migrationen in Supabase/Lovable SQL deployen
2. Smoke-Test: Start/Ende, Tracking-Confirm, Abrechnung, Storno
3. PR reviewen / mergen

## Noch offen
- Adresse der Sitter ebenfalls verschlüsseln + serverseitige PDF-Decrypt
- Echtes Servicedatum statt created_at-Fallback
