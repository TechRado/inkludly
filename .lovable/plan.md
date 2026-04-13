
# Fix: Abmelden wieder sichtbar machen

## Befund
Die Abmelde-Funktion ist nicht kaputt, sondern aktuell im falschen Header gelandet:

- `Navbar.tsx` hat weiterhin Desktop- und Mobile-Abmelden.
- Die betroffenen Seiten wie `/dashboard`, `/sitter/profil`, `/nachrichten` nutzen aber **nicht** `Navbar`, sondern `AppShell`.
- `AppShell.tsx` rendert oben nur Logo, ggf. Admin-Icon und unten die Tabs — **kein Abmelden**.
- Deshalb fehlt dir Abmelden auf den zentralen eingeloggten Screens komplett.

## Änderung
### 1. `src/components/AppShell.tsx`
Abmelden direkt im globalen Header ergänzen, damit es auf allen eingeloggten Seiten verfügbar ist:

- `signOut` aus `useAuth()` mit auslesen
- `LogOut` aus `lucide-react` importieren
- rechts im Header neben dem Admin-Icon einen Logout-Button anzeigen, aber nur wenn `user` vorhanden ist
- auf Mobile als Icon-Button, auf Desktop gern als kompakter Button mit Label „Abmelden“
- gleiche visuelle Sprache wie bestehende Header-Buttons verwenden

### 2. Keine weitere Logik nötig
- `useAuth.tsx` hat bereits funktionierendes `signOut()`
- keine Datenbankänderung nötig
- `Navbar.tsx` kann unverändert bleiben; relevant ist nur, dass `AppShell` dieselbe Funktion jetzt ebenfalls anbietet

## Ergebnis
- Abmelden ist wieder überall erreichbar, auch auf:
  - Dashboard
  - Sitter-Profil
  - Nachrichten
  - weiteren Seiten mit `AppShell`
- kein versteckter Logout mehr nur in einzelnen Layouts

## Technische Notiz
Ursache ist ein Layout-Mismatch:

```text
ParentLayout -> Navbar -> hat Logout
AppShell     -> eigener Header -> hat aktuell keinen Logout
```

Da die eingeloggten Hauptseiten `AppShell` nutzen, muss der Logout dort sitzen.
