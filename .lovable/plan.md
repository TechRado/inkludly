

## Problem
In `AppShell.tsx` ist für Eltern der "Home"-Tab auf `/abrechnung` gemappt statt auf `/dashboard`. Beim Klick auf Home landen Eltern daher im Abrechnungstool.

## Ursache
In `src/components/AppShell.tsx` (Zeilen ~38-43):
```ts
{ label: "Home", href: "/abrechnung", icon: Home },
```

Auch der Logo-Link in der Top-Bar führt Eltern auf `/abrechnung`:
```ts
<Link to={user ? (isEltern ? "/abrechnung" : "/dashboard") : "/"} ...>
```

Und die `active`-Tab-Logik enthält Sonderfälle für `/abrechnung`, die mit `/dashboard` verwechseln.

## Lösung
In `src/components/AppShell.tsx`:

1. **Eltern-Tabs**: `Home`-Tab auf `/dashboard` setzen (statt `/abrechnung`)
2. **Logo-Link**: Eltern auch auf `/dashboard` führen (statt `/abrechnung`)
3. **Active-Logik**: Die Sonderfälle für `/abrechnung` ↔ `/dashboard` entfernen, da nicht mehr nötig

## Betroffene Datei
| Datei | Aktion |
|---|---|
| `src/components/AppShell.tsx` | Eltern-Home-Tab + Logo-Link auf `/dashboard`, Active-Logik vereinfachen |

