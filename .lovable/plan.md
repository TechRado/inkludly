

# In-App Erinnerung bei nicht beendetem Einsatz

## Übersicht
Wenn ein aktiver Einsatz länger als **6 Stunden** läuft und der Nutzer noch nicht "Beenden" geklickt hat, wird eine In-App-Benachrichtigung erstellt und ein visueller Banner im Timer-Card angezeigt.

## Änderungen

### 1. `src/components/SitterDashboardView.tsx`
- Nach Laden des aktiven Bookings: Prüfe ob `actual_start` > **6 Stunden** her UND `sitter_ended_at` noch NULL
- Query `notifications` ob bereits Reminder für dieses Booking existiert
- Falls nicht: Insert Notification "Einsatz-Erinnerung ⏰" / "Dein Einsatz läuft seit über 6 Stunden — vergiss nicht, ihn zu beenden!"
- Pulsierender gelber Banner im Timer-Card nach 6h

### 2. `src/pages/Dashboard.tsx` (Eltern-Dashboard)
- Gleiche Logik: Wenn `activeBooking` > 6h alt und `parent_ended_at` noch NULL → Reminder-Notification + Banner
- Banner-Text: "⏰ Dieser Einsatz läuft seit über 6 Stunden. Vergiss nicht, ihn zu beenden!"

### 3. Visueller Banner (beide Dashboards)
- Gelber Hinweis unterhalb des LiveTimers, leicht pulsierend
- Erscheint nur wenn Einsatz > 6 Stunden aktiv

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/components/SitterDashboardView.tsx` | Reminder-Check + Banner |
| `src/pages/Dashboard.tsx` | Gleiche Reminder-Logik für Eltern |

Keine DB-Migration nötig — nutzt bestehende `notifications`-Tabelle.

