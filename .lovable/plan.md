

# SitterProfile.tsx — Dashboard-Redesign

## Übersicht
Komplettes visuelles Redesign des Sitter-Profils ohne Änderung der Logik. Neue Sektions-Struktur, sanfte Hintergrundfarben statt harter Borders, Hover-Animationen, Sticky Action Bar und optimierte Sidebar.

## Änderungen

### 1. Layout-Struktur (3 Sektionen)

**Sektion "Management"** (oben, nach Avatar):
- 2-Spalten-Grid mit "Offene Terminanfragen" und "Einsatz-Archiv" (CompletedBookingsList)
- Auf Mobile: untereinander
- Sektions-Header mit Überschrift "Management"

**Sektion "Dein öffentliches Profil"** (Mitte):
- Verfügbarkeit, Persönliche Daten, Erfahrungen, Ausbildung

**Sektion "Nachweise"** (unten):
- Zertifikate + Digitale Unterschrift (SignaturePad) gruppiert

### 2. Collapsible-Styling

- Borders entfernen (`border-0`), stattdessen sanfte Hintergrundfarben passend zum Icon:
  - Verfügbarkeit: `bg-emerald-50/40`
  - Persönliche Daten: `bg-sky-50/40`
  - Erfahrungen: `bg-amber-50/40`
  - Ausbildung: `bg-teal-50/40`
  - Zertifikate: `bg-indigo-50/40`
- Icons in "Bubbles": `rounded-xl` statt `rounded-full`, mit passender Hintergrundfarbe
- Hover auf CollapsibleTrigger: Framer Motion `whileHover={{ y: -2 }}` für leichten Shift-Effekt

### 3. Interactive Experience

**AI Skill Suggestions**: Dezenter Glow-Effekt auf dem AiSkillSuggestions-Wrapper: `shadow-[0_0_20px_rgba(139,92,246,0.15)]` (bereits teilweise vorhanden, wird verstärkt)

**Career Changer**: Statt Checkbox+Text → hochwertige Info-Card mit Heart-Icon in einer Bubble, Switch statt Checkbox, und einem kurzen motivierenden Text

### 4. Sticky Action Bar

- Fixierte Bar am unteren Bildschirmrand (`fixed bottom-0 left-0 right-0 z-50`)
- Glassmorphism: `bg-white/80 backdrop-blur-xl border-t border-white/50`
- Links: "Einnahmen & Abrechnung" Button (ghost/outline)
- Rechts: "Profil & Kalender speichern" Button (primary, dark)
- Bestehende inline Buttons (Einnahmen-Link + Save-Button) werden entfernt

### 5. Trust Score Sidebar

- `lg:sticky lg:top-20` (bereits vorhanden, wird auf `top-20` gesetzt)
- Sidebar wird etwas schmaler: max-width begrenzen oder Padding reduzieren
- Leichter Schatten-Effekt beim Scrollen

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/pages/SitterProfile.tsx` | Komplettes Layout-Refactoring: Sektionen, Collapsible-Styling, Sticky Bar, Career Changer Card |
| `src/components/AiSkillSuggestions.tsx` | Glow-Effekt verstärken (minimal) |

Keine Logik-Änderungen — alle Supabase-Calls, KI-Analyse, Trust-Score-Berechnung, Save-Funktion bleiben identisch.

