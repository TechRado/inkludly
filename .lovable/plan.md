

# Live-Tracking, Bestätigungs-Loop & Beleg-Gabelung

## Bestandsaufnahme

| Anforderung | Status |
|---|---|
| CareNeedsSelector bei Kindern | ✅ Bereits in `KindDetail.tsx` |
| Matching (Expertise + Radius) | ✅ `get_matching_sitters` RPC |
| `booking_status` Enum | ✅ Hat `pending`, `confirmed`, `completed`, `submitted` — fehlt: `active` |
| `actual_start` / `actual_end` | ❌ Fehlt |
| Sitter-Bestätigung nach Einsatz | ⚠️ `sitter_signature_confirmed_at` existiert, aber kein separater Bestätigungs-Flow |
| Beleg-Typ (Verhinderungspflege vs. Privat) | ❌ Fehlt |

## Änderungen

### 1. DB-Migration

```sql
-- Neuen Status 'active' zum Enum hinzufügen
ALTER TYPE booking_status ADD VALUE IF NOT EXISTS 'active' BEFORE 'completed';

-- Neue Spalten
ALTER TABLE bookings ADD COLUMN actual_start timestamptz;
ALTER TABLE bookings ADD COLUMN actual_end timestamptz;
ALTER TABLE bookings ADD COLUMN sitter_confirmed_at timestamptz;
ALTER TABLE bookings ADD COLUMN billing_type text DEFAULT 'verhinderungspflege';
-- billing_type: 'verhinderungspflege' oder 'privat'
```

### 2. Eltern-Dashboard: "Einsatz starten/beenden" (`MyBookingsList.tsx`)

Für Buchungen mit `status === 'confirmed'`:
- Button **"Einsatz starten"** → setzt `status: 'active'`, `actual_start: now()`
- Für `status === 'active'`: Button **"Einsatz beenden"** → setzt `actual_end: now()`, `status: 'completed'`
- Nach Beenden: Dialog mit Auswahl **Verhinderungspflege** vs. **Privat** → speichert `billing_type`

### 3. Sitter-Bestätigungs-Loop (`BookingManager.tsx`)

- Neue Sektion: "Abgeschlossene Einsätze zur Bestätigung"
- Zeigt Buchungen mit `status === 'completed'` UND `sitter_confirmed_at IS NULL`
- Anzeige: Datum, `actual_start` bis `actual_end`, berechnete Dauer
- Button **"Zeit bestätigen"** → setzt `sitter_confirmed_at: now()`
- Erst danach ist der Einsatz für den BillingAssistant sichtbar

### 4. BillingAssistant-Anpassung

- Filter: Nur Buchungen mit `sitter_confirmed_at IS NOT NULL` für die Abrechnung verwenden
- `billing_type` berücksichtigen: Verhinderungspflege → normaler Flow, Privat → separater Beleg

### 5. Punkt 1 (Symmetrisches Matching)

Bereits vollständig implementiert — keine Änderung nötig.

## Dateien

- **Migration** — `active` Enum-Wert, neue Spalten `actual_start`, `actual_end`, `sitter_confirmed_at`, `billing_type`
- `src/components/MyBookingsList.tsx` — Start/Stop-Buttons, Billing-Type-Dialog
- `src/components/BookingManager.tsx` — Sitter-Bestätigungs-Sektion für completed Buchungen
- `src/pages/BillingAssistant.tsx` — Filter auf `sitter_confirmed_at IS NOT NULL`

