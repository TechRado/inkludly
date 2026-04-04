

## Plan: Stornierung, Nicht-Erschienen-Markierung und Zuverlässigkeits-Impact

### Zusammenfassung

Beide Rollen (Eltern + Sitter) können bestätigte Buchungen stornieren. Eltern können zusätzlich einen bestätigten Einsatz als "Nicht erschienen" markieren, wenn der Sitter nicht kommt. Dieser Status fließt negativ in die Zuverlässigkeitswertung des Sitters ein.

### Schritt 1 — DB-Migration: Neuen Booking-Status + RLS

- Enum `booking_status` um `cancelled` und `no_show` erweitern
- RLS-Policy hinzufügen: Eltern dürfen eigene Buchungen updaten (`auth.uid() = parent_id`)

```sql
ALTER TYPE booking_status ADD VALUE 'cancelled';
ALTER TYPE booking_status ADD VALUE 'no_show';

CREATE POLICY "Parents can update own bookings"
ON public.bookings FOR UPDATE TO public
USING (auth.uid() = parent_id)
WITH CHECK (auth.uid() = parent_id);
```

### Schritt 2 — BookingManager.tsx (Sitter-Seite)

- Bestätigte Buchungen: "Stornieren"-Button hinzufügen → setzt Status auf `cancelled`
- Pending Buchungen: Ablehnung bleibt wie bisher (`rejected`)

### Schritt 3 — MyBookingsList.tsx (Eltern-Seite)

- Bestätigte Buchungen: Zwei neue Buttons:
  - "Stornieren" → Status auf `cancelled`
  - "Nicht erschienen" → Status auf `no_show` (nur bei bestätigten Buchungen)
- Pending Buchungen: "Stornieren"-Button → setzt auf `cancelled`
- Status-Badges erweitern um `cancelled` (grau) und `no_show` (rot/warnung)

### Schritt 4 — TrustBadge.tsx: Zuverlässigkeitsberechnung anpassen

Die `computeDynamicBadges`-Funktion bekommt einen neuen Parameter `noShowCount`. Die Zuverlässigkeitsrate wird angepasst:

- Bisherig: `(confirmed + completed) / total >= 95%`
- Neu: `no_show`-Buchungen zählen doppelt negativ. Formel: `(confirmed + completed) / (total) * 100`, wobei `no_show` bereits im `total` enthalten ist und NICHT in confirmed/completed gezählt wird. Ab 1+ no_shows sinkt die Rate deutlich.
- Zusätzlich: Bei 2+ no_shows wird das "Zuverlässig"-Badge komplett entzogen, unabhängig von der Rate.

### Schritt 5 — SitterDetail.tsx: no_show-Count durchreichen

Beim Laden der Booking-Statistiken für einen Sitter wird `no_show` als eigener Zähler mitgeladen und an `computeDynamicBadges` übergeben.

### Technische Details

- `cancelled` ist neutral — beeinflusst die Zuverlässigkeit nicht (wird aus `totalBookings` herausgerechnet)
- `no_show` ist negativ — bleibt in `totalBookings`, zählt aber nicht als bestätigt/abgeschlossen
- Kein neues Schema nötig außer den zwei Enum-Werten und einer RLS-Policy

