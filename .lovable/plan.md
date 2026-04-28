# Footer auch im Dashboard anzeigen

## Ziel
Eingeloggte User müssen den Footer (mit Impressum, Datenschutz, AGB sowie den rechtlichen Hinweisen zu Vermittler-Status und RDG) erreichen können. Aktuell ist der Footer nur auf der Landing Page (`/`) sichtbar — im eingeloggten Bereich gar nicht. Das ist rechtlich problematisch (Impressumspflicht).

## Lösung
Footer zusätzlich auf dem Dashboard (`/dashboard`) anzeigen. Auf den anderen App-Seiten (Suche, Profil, Nachrichten, Buchungen etc.) bleibt er ausgeblendet, damit diese Arbeitsbereiche aufgeräumt bleiben. So ist der Footer immer in maximal einem Klick erreichbar:
- Nicht eingeloggt → Landing Page
- Eingeloggt → Tab "Home/Dashboard"

## Änderungen

**`src/pages/Dashboard.tsx`**
- Import von `Footer` aus `@/components/Footer` ergänzen
- `<Footer />` direkt vor dem schließenden `</AppShell>` einsetzen, damit er unten am Ende des Dashboard-Inhalts erscheint und über den Bottom-Tabs steht

Keine weiteren Dateien betroffen. AppShell bleibt unverändert (kein globaler Footer mehr), Landing Page (`src/pages/Index.tsx`) behält ihren Footer.

## Nicht enthalten
- Keine Inhalts- oder Designänderungen am Footer selbst
- Kein Mini-Footer auf anderen Seiten
- Kein Re-Add im AppShell
