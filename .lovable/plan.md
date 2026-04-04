

## Plan: Eigene Seiten pro Dashboard-Icon

Aktuell verlinken die Icons "Termine", "Meine Buchungen" und die Kinder-Karten alle auf `/eltern/profil`, wo alles zusammen angezeigt wird. Stattdessen bekommt jedes Icon seine eigene, fokussierte Seite.

### Neue Seiten

**1. `/kind/:id` -- Kind-Detailseite**
- Neue Datei `src/pages/KindDetail.tsx`
- Zeigt nur die Infos zu einem Kind: Name, Geburtsjahr, Diagnosen, Kommunikation, Pflege-Bedürfnisse, Versicherungsdaten, Notizen
- Daten aus `children` + `child_care_needs` Tabellen laden (per `id` Parameter)
- Read-only Ansicht (Bearbeiten weiterhin im Profil)
- Dashboard-Kinder-Bubbles verlinken auf `/kind/{child.id}` statt `/eltern/profil`

**2. `/buchungen` -- Buchungsseite**
- Neue Datei `src/pages/Buchungen.tsx`
- Rendert die existierende `CompletedBookingsList` Komponente (abgeschlossene Einsätze mit Bewertungen)
- Plus `MyBookingsList` für alle Buchungen (pending, confirmed, cancelled etc.)
- Dashboard-Icon "Meine Buchungen" verlinkt auf `/buchungen`

**3. `/termine` -- Termine-Seite**
- Neue Datei `src/pages/Termine.tsx`
- Zeigt nur anstehende Buchungen (Status `pending` + `confirmed`) aus `MyBookingsList`
- Oder: filtert die Buchungen auf "upcoming only"
- Dashboard-Icon "Termine" verlinkt auf `/termine`

### Änderungen an bestehenden Dateien

**`src/pages/Dashboard.tsx`**
- Kinder-Links: `/eltern/profil` → `/kind/${child.id}`
- Termine-href: `/eltern/profil` → `/termine`
- Meine Buchungen-href: `/eltern/profil` → `/buchungen`

**`src/App.tsx`**
- 3 neue Routes: `/kind/:id`, `/buchungen`, `/termine`

### Kein Änderungsbedarf
- `ElternProfile.tsx` bleibt unverändert (vollständiges Datencenter)
- Nachrichten (`/nachrichten`) und Kassen-Budget (`/abrechnung`) haben bereits eigene Seiten

