

# Einsatz starten/beenden mit Dual-Bestätigung & Abrechnungs-Integration

## Übersicht
Beide Seiten (Sitter UND Eltern) müssen den Einsatz starten und beenden können. Ein Einsatz wird erst dann als "completed" markiert und für die Abrechnung freigegeben, wenn **beide Parteien** bestätigt haben.

## Neues Datenmodell (Migration)

Neue Spalten auf `bookings`:
- `parent_started_at TIMESTAMPTZ` — Zeitpunkt, wann Eltern "Einsatz starten" klickt
- `sitter_started_at TIMESTAMPTZ` — Zeitpunkt, wann Sitter "Einsatz starten" klickt
- `parent_ended_at TIMESTAMPTZ` — Zeitpunkt, wann Eltern "Einsatz beenden" klickt
- `sitter_ended_at TIMESTAMPTZ` — Zeitpunkt, wann Sitter "Einsatz beenden" klickt

`actual_start` und `actual_end` bleiben bestehen und werden automatisch gesetzt, wenn **beide** gestartet/beendet haben.

## Logik-Ablauf

```text
confirmed → [Sitter ODER Eltern klickt "Starten"]
         → status bleibt "confirmed", sitter_started_at/parent_started_at wird gesetzt
         → [Zweite Partei klickt "Starten"]
         → status = "active", actual_start = NOW()

active   → [Sitter ODER Eltern klickt "Beenden"]
         → status bleibt "active", sitter_ended_at/parent_ended_at wird gesetzt
         → [Zweite Partei klickt "Beenden"]
         → status = "completed", actual_end = NOW()
         → Booking ist jetzt für Abrechnung verfügbar
```

## Änderungen

### 1. DB-Migration
- 4 neue Spalten auf `bookings` (alle nullable TIMESTAMPTZ)

### 2. `src/components/MyBookingsList.tsx` (Eltern-Seite)
- `handleStartSession`: Setzt `parent_started_at`. Prüft ob `sitter_started_at` bereits existiert → wenn ja, setzt `status = "active"` + `actual_start`
- `handleEndSession`: Setzt `parent_ended_at`. Prüft ob `sitter_ended_at` bereits existiert → wenn ja, setzt `status = "completed"` + `actual_end`
- UI: Zeigt an ob die andere Seite schon gestartet/beendet hat ("Fachkraft hat gestartet ✓")
- Fetch: `parent_started_at, sitter_started_at, parent_ended_at, sitter_ended_at` mitladen

### 3. `src/components/BookingManager.tsx` (Sitter-Seite)
- Neue `handleStartSession` Funktion: Setzt `sitter_started_at`. Prüft ob `parent_started_at` existiert → wenn ja, Status → "active"
- Neue `handleEndSession` Funktion: Setzt `sitter_ended_at`. Prüft ob `parent_ended_at` existiert → wenn ja, Status → "completed"
- UI: "Einsatz starten" Button bei confirmed-Bookings (wenn heute), "Einsatz beenden" bei active
- Status-Anzeige: "Eltern hat gestartet ✓" / "Warte auf Bestätigung der Eltern"

### 4. `src/components/SitterDashboardView.tsx`
- "Einsatz starten" Button im Next-Job-Card: Ruft gleiche Logik auf (setzt `sitter_started_at`, prüft dual-confirm)
- Neuer State für `sitter_started_at`/`parent_started_at` des nächsten Bookings

### 5. `src/pages/Dashboard.tsx` (Eltern-Dashboard)
- Bei confirmed Bookings mit heutigem Tag: "Einsatz starten" Button anzeigen
- Gleiche Dual-Logik wie MyBookingsList

### 6. Abrechnungs-Integration
- **Keine Änderung nötig** in `BillingAssistant.tsx` — es filtert bereits auf `status === "completed"`. Da Bookings erst nach Dual-Bestätigung auf "completed" gesetzt werden, fließen automatisch nur gegenseitig bestätigte Einsätze in die Abrechnung.

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `supabase/migrations/` | 4 neue Spalten auf bookings |
| `src/components/MyBookingsList.tsx` | Dual-Start/End Logik + UI-Feedback |
| `src/components/BookingManager.tsx` | Start/End Buttons + Dual-Logik |
| `src/components/SitterDashboardView.tsx` | Einsatz-starten mit Dual-Check |
| `src/pages/Dashboard.tsx` | Einsatz-starten für Eltern |

