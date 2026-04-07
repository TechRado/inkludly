

## Plan: Sitter-Tabs anpassen + Eltern-Profil optisch wie Sitter-Profil gestalten

### 1. AppShell — "Suche" aus Fachkraft-Tabs entfernen

**Datei:** `src/components/AppShell.tsx`

Die Fachkraft-Tabs ändern von 4 auf 3 Tabs:
- Dashboard, ~~Suche~~, Nachrichten, Profil → **Dashboard, Nachrichten, Profil**

### 2. ElternProfile komplett neu gestalten (Sitter-Profil-Stil)

**Datei:** `src/pages/ElternProfile.tsx`

Das aktuelle Eltern-Profil nutzt kleine `bg-card rounded-xl` Karten mit kleiner Schrift. Das Sitter-Profil hingegen hat:
- Großer zentrierter Avatar mit Gradient-Ring (`w-32 h-32`, `ring-4 ring-white`, `shadow-xl`)
- Große Überschrift darunter (`text-2xl font-black`)
- Weiße Karten mit `rounded-[1.5rem]`, `shadow-sm`, Collapsible-Sektionen mit Icons in farbigen Kreisen
- Pastellfarbene Icon-Badges (orange, emerald, rose, etc.)

Konkret umsetzen:
- **Avatar-Bereich**: Zentriert, groß (w-32 h-32), mit gradient bg und ring, Upload-Overlay wie bisher
- **Persönliche Daten**: Collapsible mit Icon-Badge (wie Sitter), `rounded-[1.5rem]` Karten, `p-4` padding
- **Kinder-Sektionen**: Jedes Kind als eigene `rounded-[1.5rem]` Karte mit farbigem Icon-Badge im Header
- **Quick-Links** (Buchungen, Abrechnung, Antrag): Als Karten mit Icons in farbigen Kreisen statt Emoji-Präfix
- **Save-Button**: Beibehalten, aber mit Sitter-Stil (gradient oder prominent)
- **Abmelden + Footer**: Beibehalten, aber visuell angepasst

### Dateien

| Datei | Änderung |
|-------|----------|
| `src/components/AppShell.tsx` | "Suche"-Tab aus Fachkraft-Navigation entfernen |
| `src/pages/ElternProfile.tsx` | Komplettes visuelles Redesign im Sitter-Profil-Stil |

### Keine Datenbank-Änderungen nötig

