

# Anpassungen: Abrechnung-Reiter & Abmelden in Header

## Analyse
- Der **"Abmelden"-Button** existiert bereits in der Navbar (Desktop + Mobile). Er muss nur aus dem SitterProfile entfernt werden.
- Der **"Einnahmen & Abrechnung"-Reiter** soll visuell an die anderen Collapsible-Sektionen angepasst werden (gleicher Stil mit Icon-Bubble, gleiche Höhe/Padding).

## Änderungen

### 1. `src/pages/SitterProfile.tsx`
- **Abmelden-Button entfernen** (Zeile ~915-917) — er ist redundant, da die Navbar ihn bereits anzeigt.
- **Abrechnung-Button anpassen**: Gleicher Stil wie die Collapsible-Trigger (z.B. Zertifikate, Digitale Unterschrift):
  - Icon in farbiger Bubble (rose/amber Gradient, wie die anderen Sektionen)
  - Gleiche Padding/Rundung wie die anderen Sektionen (`p-4`, `rounded-[1.5rem]`)
  - ChevronRight beibehalten als Hinweis, dass es eine Navigation ist

### 2. Keine Änderung an `src/components/Navbar.tsx`
Die Navbar hat bereits den Abmelden-Button für eingeloggte User (Desktop und Mobile).

## Ergebnis
- Abmelden ist immer über den Header erreichbar
- Abrechnung-Reiter passt visuell zu den anderen Sektionen
- Sauberer Profilabschluss mit dem Speichern-Button als letztes Element

