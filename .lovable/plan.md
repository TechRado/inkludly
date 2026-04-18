
## Plan: Test-Reset für beide Eltern-Konten

Lösche alle einsatz- und zahlungsbezogenen Daten für **Alex Radowski** (`218a08c9…`) und **Radde** (`7ac8d482…`), sodass das Budget komplett unverbraucht erscheint.

### Schritt 1 – Daten löschen (über Insert/Delete-Tool)

Reihenfolge wegen logischer Abhängigkeiten:

1. `billing_submissions` → wo `billing_history_id` zu den beiden Eltern gehört
2. `billing_cancellations` → wo `parent_id` einer der beiden ist
3. `billing_history` → für beide Eltern
4. `manual_trackings` → für beide Eltern (aktuell 0, sicherheitshalber)
5. `bookings` → für beide Eltern (aktuell 5)

`reviews` werden via `booking_id` referenziert – falls vorhanden, vorher mitlöschen.

### Schritt 2 – Profil-Felder zurücksetzen

```sql
UPDATE profiles
SET external_spent = 0,
    pflegedienst_sachleistung_monthly = 0,
    budget_boost_active = false
WHERE user_id IN ('218a08c9-afe7-4822-925d-0c7d3871caa0',
                  '7ac8d482-2d8e-4a38-bbbd-dae780d3391d');
```

### Schritt 3 – Verifikation

`SELECT count` über alle 5 Tabellen ausgeben, um zu zeigen dass alles auf 0 ist.

### Was NICHT angefasst wird

- `children`, `child_care_needs`, `profiles` (Stammdaten)
- `wizard_completed`, `care_level`, `care_start_date` etc. – damit der Budget-Booster weiter rechnet
- Andere User
- Code-Dateien (rein Daten-Reset, kein Code-Change)

### Hinweis

Da das `bookings`-Schema kein DELETE per RLS erlaubt, läuft der Delete als Service-Role über das Insert-Tool. Das ist ein einmaliger Test-Reset und reversibel nur via Backup.
