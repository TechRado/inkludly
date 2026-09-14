# Übernacht-Buchungen: `ends_next_day` + Zeitslot "nachts"

## Datenbank-Migration (SQL liegt vor, wird exakt so ausgeführt)

```sql
ALTER TABLE public.availability_slots
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TABLE public.manual_trackings
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TYPE public.time_slot_type ADD VALUE IF NOT EXISTS 'nachts';
```

Damit können Betreuungen über Mitternacht hinaus korrekt erfasst werden (z. B. 22:00–06:00), und Sitter können "nachts" als Zeitslot anbieten.

## Code-Anpassungen nach der Migration

1. **Buchungsformular (Eltern)**: Ende-Zeit kleiner als Start-Zeit erlauben und automatisch `ends_next_day = true` setzen (oder Toggle "endet am Folgetag").
2. **Sitter-Verfügbarkeit**: gleiche Logik für `availability_slots`; neuen Zeitslot "nachts" in der Auswahl anbieten.
3. **Manuelle Zeiterfassung** (`manual_trackings`): Folgetag-Option beim Erfassen.
4. **Dauer-/Preisberechnung**: bei `ends_next_day` Endzeit + 24h rechnen, damit Stundenzahl und `calculate_booking_price` korrekt bleiben.
5. **Anzeige**: Buchungslisten, Bestätigungs-Flows und PDF-Abrechnungen zeigen "(bis Folgetag)" bzw. "nachts" verständlich an.
6. **Validierung**: keine negativen Dauern mehr als Fehler, wenn Folgetag markiert ist; ohne Folgetag bleibt Ende > Start Pflicht.

## Technisch

- Betroffene Tabellen: `bookings`, `availability_slots`, `manual_trackings`, `sitter_time_slots` (Enum `time_slot_type`).
- Die generierten Typen werden nach der Migration erneuert; erst danach werden die Code-Anpassungen gebaut.
- Bestehende Datensätze bleiben unverändert (`ends_next_day = false`).
