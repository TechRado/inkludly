

# Fix: Abmelden-Funktion & Breite von Einnahmen/Speichern

## Problem
1. **Abmelden fehlt komplett** — Der Button wurde aus dem Profil entfernt, aber die Navbar zeigt ihn für Fachkräfte möglicherweise nicht korrekt an, oder er ist auf Mobile nicht sichtbar genug.
2. **Einnahmen & Speichern-Button zu breit** — Diese beiden Elemente (Zeilen 896-914) liegen *außerhalb* des Grid-Containers (`grid-cols-3`), daher nehmen sie die volle `max-w-5xl`-Breite ein statt nur die linke Spalte (`col-span-2`) wie alle anderen Sektionen.

## Änderungen

### 1. `src/pages/SitterProfile.tsx`
- **Einnahmen-Button und Speichern-Button** in die linke Spalte (`lg:col-span-2 space-y-6`) verschieben — direkt nach dem Archiv-Collapsible (Zeile 845), vor dem schließenden `</div>` der linken Spalte.
- Dadurch sind sie bündig mit allen anderen Collapsible-Sektionen.

### 2. `src/components/Navbar.tsx`
- Prüfen, ob der Abmelden-Button für `fachkraft`-Rolle korrekt angezeigt wird. Der Code zeigt ihn bereits für alle eingeloggten User — hier ist keine Änderung nötig.
- Falls das Problem ist, dass Abmelden auf Mobile im Hamburger-Menü "versteckt" ist: Einen kleinen Logout-Icon-Button direkt neben dem Hamburger-Menü in der Mobile-Topbar hinzufügen (sichtbar ohne Menü zu öffnen).

### Ergebnis
- Einnahmen & Speichern sind so breit wie die Collapsible-Sektionen (bündig)
- Abmelden ist immer sichtbar im Header (Desktop + Mobile)

