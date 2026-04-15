

# Manuelle Einsatz-Nacherfassung mit Handshake-Logik

## Übersicht
Eltern und Sitter können Einsätze manuell nacherfassen (Datum, Start, Ende). Der jeweils andere Part muss bestätigen (Handshake). Nur bestätigte Einträge fließen ins Abrechnungs-PDF.

## 1. Datenbank-Migration

Neue Tabelle `manual_trackings`:

| Spalte | Typ | Beschreibung |
|---|---|---|
| `id` | uuid PK | |
| `parent_id` | uuid NOT NULL | Eltern user_id |
| `sitter_profile_id` | uuid NOT NULL | Sitter-Profil |
| `date` | date NOT NULL | Einsatz-Datum |
| `start_time` | time NOT NULL | Startzeit |
| `end_time` | time NOT NULL | Endzeit |
| `created_by` | uuid NOT NULL | Wer hat erfasst |
| `status` | text NOT NULL DEFAULT 'pending_confirmation' | Status |
| `parent_confirmed_at` | timestamptz | Eltern-Bestätigung |
| `sitter_confirmed_at` | timestamptz | Sitter-Bestätigung |
| `confirmed_at` | timestamptz | Beide bestätigt → Revisionssicher |
| `notes` | text | Optionale Anmerkung |
| `created_at` | timestamptz DEFAULT now() | |

RLS: Eltern sehen eigene (parent_id), Sitter sehen eigene (sitter_profile_id). Insert wenn parent_id = auth.uid() ODER sitter_profile_id = eigenes Profil. Update für Bestätigung durch beide Seiten.

## 2. Neue Komponente: `ManualTrackingDialog.tsx`

- Dialog mit Formular: Datum (DatePicker), Startzeit, Endzeit
- Sitter-/Eltern-Auswahl (je nach Rolle): Dropdown der bestehenden Buchungspartner
- Validierung: Endzeit > Startzeit, Datum nicht in der Zukunft
- Insert in `manual_trackings` + Notification an die Gegenpartei

## 3. Neue Komponente: `PendingTrackingsList.tsx`

- Zeigt offene Nacherfassungen die auf Bestätigung warten
- Button "Bestätigen" → setzt `parent_confirmed_at` oder `sitter_confirmed_at`
- Wenn beide bestätigt → Status auf `confirmed`, `confirmed_at` = now()
- Ablehnungs-Option mit Notification

## 4. Dashboard-Integration

**Eltern-Dashboard (`Dashboard.tsx`):**
- Button "Einsatz manuell nacherfassen" unter dem Billing-CTA
- Pending-Trackings-Hinweis wenn offene Bestätigungen vorliegen

**Sitter-Dashboard (`SitterDashboardView.tsx`):**
- Gleicher Button + Pending-Hinweis im Dashboard

## 5. Billing-Integration (`BillingAssistant.tsx`)

- Bestätigte `manual_trackings` (status = 'confirmed') werden zusätzlich zu `bookings` geladen
- In der Abrechnungsübersicht und im PDF mit Kennzeichnung "Manuell nacherfasst"
- `confirmed_at` wird im PDF als Bestätigungszeitpunkt dokumentiert (Revisionssicherheit)

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| Migration | Neue Tabelle `manual_trackings` + RLS |
| `src/components/ManualTrackingDialog.tsx` | NEU: Formular für Nacherfassung |
| `src/components/PendingTrackingsList.tsx` | NEU: Offene Bestätigungen |
| `src/pages/Dashboard.tsx` | Button + Pending-Hinweis für Eltern |
| `src/components/SitterDashboardView.tsx` | Button + Pending-Hinweis für Sitter |
| `src/pages/BillingAssistant.tsx` | Confirmed Trackings in Abrechnung einbeziehen |

