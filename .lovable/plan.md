

# Admin-Link in Navbar hinzufügen

## Problem
Die Navbar zeigt keinen Link zum Admin-Panel. Nutzer mit Admin-Rolle müssen die URL manuell eingeben.

## Lösung
In `src/components/Navbar.tsx` einen "Admin"-Link einfügen, der nur für Nutzer mit der Rolle `admin` sichtbar ist.

## Technische Umsetzung

**Datei: `src/components/Navbar.tsx`**
- Prüfe ob `roles.includes("admin")` 
- Füge einen Admin-Link mit Shield-Icon zu `navLinks` hinzu (nur wenn admin)
- Erscheint in Desktop- und Mobile-Navigation

## Schnelltest jetzt
Du kannst sofort `/admin` in die URL-Leiste des Previews eingeben, um das Admin-Panel zu sehen.

