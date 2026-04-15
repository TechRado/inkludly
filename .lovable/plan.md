

# Feedback-Button, Gründer-Text & Einsatz-Nacherfassung umstrukturieren

## Übersicht
3 Änderungen: (1) Separater Feedback-Button im Eltern- und Sitter-Dashboard, (2) Gründer-Story bleibt in beiden Dashboards, (3) Einsatz-Nacherfassung aus dem Dashboard entfernen und ins Sitter-Profil unter "Management" verschieben.

## Änderungen

### 1. Separater Feedback-Button im Eltern-Dashboard (`Dashboard.tsx`)
- Neuen eigenständigen CTA-Button hinzufügen (neben den bestehenden Buttons "Einsatz abrechnen" etc.)
- Design: `✉️ Feedback direkt an mich` — ähnlich wie die anderen CTA-Buttons (rounded pill, outline-Stil)
- Öffnet den bestehenden `FeedbackDialog`
- Der Feedback-Button in der Gründer-Story-Card bleibt ebenfalls erhalten

### 2. Separater Feedback-Button im Sitter-Dashboard (`SitterDashboardView.tsx`)
- Gleicher eigenständiger Feedback-Button unterhalb der bestehenden Sektionen

### 3. Einsatz-Nacherfassung aus Eltern-Dashboard entfernen (`Dashboard.tsx`)
- Den "Einsatz manuell nacherfassen" Button (Zeile 203-216) entfernen
- Den `ManualTrackingDialog` und `PendingTrackingsList` aus dem Eltern-Dashboard entfernen
- Zugehörige State-Variablen und Imports aufräumen

### 4. Einsatz-Nacherfassung aus Sitter-Dashboard entfernen (`SitterDashboardView.tsx`)
- Die "Einsatz-Nacherfassungen"-Sektion (Zeile 449-470) entfernen
- `ManualTrackingDialog` und zugehörige States aufräumen

### 5. Einsatz-Nacherfassung ins Sitter-Profil (`SitterProfile.tsx`)
- Neue `SectionCollapsible` unter "Management" (Zeile 540-558) hinzufügen: "Einsatz-Nacherfassungen"
- Icon: `ClipboardEdit`, `bg-indigo-500`
- Inhalt: `PendingTrackingsList` + Button "Einsatz manuell nacherfassen" → öffnet `ManualTrackingDialog`
- Imports für `ManualTrackingDialog`, `PendingTrackingsList`, `ClipboardEdit` hinzufügen

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/pages/Dashboard.tsx` | Tracking entfernen, Feedback-Button als eigenen CTA hinzufügen |
| `src/components/SitterDashboardView.tsx` | Tracking-Sektion entfernen, Feedback-Button hinzufügen |
| `src/pages/SitterProfile.tsx` | Tracking-Sektion unter Management hinzufügen |

Keine DB-Änderungen nötig. Gründer-Text bleibt unverändert.

