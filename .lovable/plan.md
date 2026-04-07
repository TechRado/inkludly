

## Plan: Auth-Seite im neuen inkludly-Design umgestalten

### Ziel
Die Login/Registrieren/Passwort-vergessen-Ansicht (`src/pages/Auth.tsx`) visuell an den neuen Profil-Stil anpassen: `rounded-[1.5rem]`-Karten, Pastell-Akzente, weiche Schatten, großes Logo mit Gradient, farbige Icon-Badges.

### Datei
`src/pages/Auth.tsx` — nur diese Datei wird geändert. Keine Logik-Änderungen, rein visuelles Redesign.

### Änderungen im Detail

1. **Hintergrund**: Sanfter Gradient-Hintergrund (`bg-gradient-to-b from-sky-50/60 to-white`) statt flachem `bg-background`.

2. **Logo-Bereich**: Großes zentriertes Logo mit `w-16 h-16` Gradient-Circle und Shield-Icon, darunter "SpezialSitter" in `text-2xl font-black`. Subtitle in `text-muted-foreground`.

3. **Haupt-Karte**: `rounded-[1.5rem] shadow-lg border-0 p-8` statt `rounded-2xl border card-elevated`.

4. **Rollen-Auswahl (Registrierung)**: Zwei große Karten nebeneinander statt kleine Buttons. Jede mit pastellfarbenem Icon-Circle (z.B. sky für Eltern, rose für Fachkraft), Label und kurzer Beschreibung. Aktive Karte mit farbigem Ring.

5. **Input-Felder**: `rounded-xl` mit leicht größerem Padding, Labels mit kleinen farbigen Icons davor (Mail, Lock, User).

6. **Disclaimer-Box (Registrierung)**: `rounded-[1.2rem]` mit `bg-amber-50/60 border-amber-200/60` statt `bg-accent/50`.

7. **Submit-Button**: `rounded-xl h-12 text-base font-semibold` mit Gradient-Hintergrund, `shadow-md`.

8. **Passwort-vergessen-Ansicht**: Gleicher Karten-Stil, zentriertes Icon in pastellem Kreis oben.

9. **Toggle Login/Register**: Als dezenter Link unterhalb der Karte, etwas größere Schrift.

### Keine Änderungen an
- Authentifizierungs-Logik (Login, Signup, Forgot Password)
- Routing / Navigation
- Datenbank

