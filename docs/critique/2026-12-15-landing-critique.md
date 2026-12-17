# Design-Critique: inkludly.de Landingpage

- **Datum:** 2026-12-15
- **Methode:** Impeccable `/impeccable critique`. Zwei getrennte Prüfungen: Design-Review sowie Detektor und Browser-Messung.
- **Ziel:** https://inkludly.de (Landingpage, Modus "Persuade")
- **Score:** 15/36 (42 %, "Poor"). Heuristik 7 ist n/a.
- **Status:** offen. Noch nichts davon umgesetzt.

> **Hinweis für Coding-Agents:** Die Zeilennummern stammen vom Branch `feat/overnight-care` @ `25bdd60`. Die Live-Seite wich davon ab. Bevor du etwas fixt, prüfe die Stelle im aktuellen Code. Arbeite nach Priorität: zuerst P0, dann P1. Wenn ein Finding erledigt ist, setze seinen Status unten auf `fixed`.
>
> Die Critique zeigt den Live-Stand vom 15.12. Seit dem 17.12. ist die Website bis zum Launch offline (siehe STATUS.md). Es gelten die festen Entscheidungen in AGENTS.md: kostenlos, keine Abrechnung über inkludly, keine erfundenen Beträge (Unbelegtes bekommt `TODO(verify)`).

## Kernaussage

1. Die Seite verkauft das Falsche. Das Alleinstellungsmerkmal, die Hilfe bei der Abrechnung mit der Pflegekasse (Verhinderungspflege, Entlastungsbetrag, §39/§45b SGB XI), kommt nirgends vor.
2. Der Hauptweg endet in einer Sackgasse. "Betreuung finden" öffnet das Login. Die Registrierung verlangt dann einen Beta-Code, den die Landingpage nie erwähnt.
3. Die Barrierefreiheit verfehlt WCAG AA an zentralen Stellen. Für eine Inklusions-Marke ist das kritisch.
4. Auf dem Desktop wird nur das Phone-Layout gestreckt.
5. Stärken, die bleiben sollen: die Gründer-Story (authentisch), die Tonalität ("euer Kind", "wieder durchatmen") und die technische Basis (`lang="de"`, sichtbarer Fokus, keine Konsolenfehler).

## Heuristik-Scores

| # | Heuristik | Score | Hauptproblem |
|---|---|---|---|
| 1 | Systemstatus | 2 | /registrieren öffnet das Login; Erfolg wird nur als Toast gemeldet |
| 2 | Sprache der echten Welt | 2 | "Verhinderungspflege"/"Entlastungsbetrag" fehlen |
| 3 | Nutzerkontrolle | 2 | Kein Rückweg von /auth; 404-Links |
| 4 | Konsistenz | 1 | 3 Logos, 4 Rollennamen, 2 Footer |
| 5 | Fehlervermeidung | 1 | Beta-Code wird nicht angekündigt |
| 6 | Wiedererkennen | 3 | Felder haben nur Placeholder |
| 7 | Flexibilität | n/a | Marketing-Seite |
| 8 | Ästhetik/Minimalismus | 2 | Deko-Rauschen, gestrecktes Desktop-Layout |
| 9 | Fehlerbehebung | 1 | Rohe englische Supabase-Fehler |
| 10 | Hilfe | 1 | Keine FAQ; "So funktioniert's" führt auf 404 |

## Alle Findings

| ID | P | Status | Wo | Problem | Fix | Impeccable-Befehl |
|---|---|---|---|---|---|---|
| F1 | P0 | open | src/pages/Index.tsx (Hero + Sections) | Der Pflegekassen-Nutzen fehlt komplett | Subline im Hero plus eigene Section: Betreuung kann über die Pflegekasse laufen (Verhinderungspflege, Entlastungsbetrag); inkludly liefert Stundennachweis und Quittung als PDF. Beträge nur belegt, sonst `TODO(verify)`. Link auf `/antrag-verhinderungspflege`, falls die Route noch existiert | clarify, shape |
| F2 | P0 | open | Index.tsx Hero-CTA → `/registrieren`; Auth.tsx (`isSignUp` initial false) | `/registrieren` zeigt das Login | Signup-Zustand aus Pfad oder `?signup=1` initialisieren | harden |
| F3 | P0 | open | Auth.tsx Beta-Code-Feld; Index.tsx "Kostenlos für die ersten Familien" | Der Beta-Code wird auf der Landingpage nicht angekündigt, dadurch Sackgasse | Beta offen kommunizieren und Warteliste (E-Mail) statt Sackgasse. **Produktentscheidung offen:** Warteliste, Signup ohne Code oder Code mit Erklärung | harden |
| F4 | P1 | open | Index.tsx Sitter-CTA "Ich möchte betreuen" | Gleiche URL wie Eltern-CTA, Rolle nicht vorausgewählt | `/registrieren?rolle=sitter`, Rolle aus dem Param setzen | harden |
| F5 | P1 | open | Index.tsx, zwei Hero-CTAs | Zwei gleich starke CTAs spalten die Aufmerksamkeit | Ein primärer Eltern-CTA; Betreuer:innen bekommen eigene Section weiter unten | layout |
| F6 | P1 | open | Footer.tsx Links `/eltern`, `/sitter`, `/wie-es-funktioniert` | Keine Routes, führen auf 404 | Seiten bauen (zuerst "So funktioniert's") oder Links entfernen | harden |
| F7 | P1 | open | Index.tsx, AppShell.tsx (Bottom-Tab-Bar) | Auf dem Desktop wird das Mobile-Layout gestreckt, Buttons 1340px breit | Max-Width-Container, 2-Spalten-Hero ab md, Top-Nav statt Tab-Bar ab md | adapt, layout |
| F11 | P1 | open | src/components/ui/button.tsx `bg-primary` (hsl 211 42% 50%) | Weißer Text auf Primary: 4.2:1 (< 4.5 AA) | Primary etwa auf hsl(211 50% 40%) abdunkeln | colorize, audit |
| F12 | P1 | open | Footer.tsx (`text-muted-foreground/50`, `/60`, `/70`), Index.tsx Reassurance-Zeile | Kontrast 1.9–4.0:1 | muted-foreground auf etwa 40 % Lightness; keine Opacity-Modifier; Reassurance-Zeile mind. 14px | audit |
| F13 | P1 | open | Index.tsx Framer-Motion `whileInView`; Auth.tsx Endlos-Animationen | Framer Motion ignoriert reduced motion (nur eine CSS-Regel vorhanden); Inhalte starten mit opacity 0 | `<MotionConfig reducedMotion="user">`, Inhalte standardmäßig sichtbar, Endlos-Loops stoppen | animate, audit |
| F16 | P1 | open | Auth.tsx Inputs + Rollen-Buttons | Nur Placeholder, keine Labels, kein autocomplete, kein aria-pressed | Sichtbare Labels, `autocomplete="email"` / `"new-password"` / `"current-password"`, `aria-pressed`, Inline-Fehler mit `aria-describedby` | harden |
| F17 | P1 | open | Auth.tsx Fehlerbehandlung + Erfolgs-Toast | Roher englischer Supabase-`error.message`; Erfolg nur als Toast | Fehler auf deutsche Klartexte am Feld mappen; nach Signup eine bleibende Bestätigungsseite mit E-Mail und nächstem Schritt | clarify, harden |
| F19 | P1 | open | AppShell.tsx Tab "Suche" (ProtectedRoute) | Tab leitet Besucher zum Login um | Für Gäste ausblenden oder öffentlichen Teaser zeigen | harden |
| F26 | P1 | open | Auth.tsx Submit-Button (Gradient amber→rose→sky) | Weißer Text 1.7–2.2:1 | Solide dunkle Primary-Fläche | colorize |
| F8 | P2 | open | Index.tsx Legal-Block über dem Footer | Doppelter Legal-Block und doppeltes Copyright | Block in Index.tsx löschen | distill |
| F9 | P2 | open | AppShell.tsx (Sparkles), Footer.tsx (Heart), Auth.tsx (Sun) | 3 verschiedene Logos | Ein Logo überall | polish |
| F10 | P2 | open | Index.tsx Blobs, AppShell.tsx Header-Gradient + Regenbogen-Streifen, Icon-Kacheln | Generische Deko, keine feste Palette | 1 Primärfarbe + 1 warmer Akzent; Inklusion über echte Bilder zeigen | quieter, colorize |
| F14 | P2 | open | Index.tsx, Footer.tsx, Auth.tsx | 4 Namen für eine Rolle (Betreuer, Betreuer:in, Fachkraft, Sitter) | Überall "Betreuer:in" | clarify |
| F15 | P2 | open | Index.tsx Sitter-CTA aria-label | aria-label ≠ sichtbarer Text (WCAG 2.5.3) | aria-label entfernen | audit |
| F18 | P2 | open | Auth.tsx | Kein Rückweg zur Landingpage | "← Zurück" + Logo-Link auf "/" | harden |
| F20 | P2 | open | Index.tsx Hero | "Plattform im Aufbau" steht vor dem Nutzen; Subline vage | Beta-Hinweis unter den CTA; Region und Kosten nennen | clarify |
| F21 | P2 | open | Index.tsx + FounderNote.tsx | Gründer-Block doppelt; "kein professioneller Entwickler" kostet Vertrauen | Zu einem Block zusammenführen, Entwickler-Satz streichen | distill |
| F22 | P2 | open | Index.tsx "Was uns wichtig ist" | Behauptet "besser" ohne Beleg; Führungszeugnis nur "möglich" | 3-Schritte "So funktioniert's" und konkrete Prüf-Fakten | clarify |
| F28 | P2 | open | AppShell.tsx Bottom-Nav "HOME" | Weiß auf Emerald 2.5:1 | Dunklerer Hintergrund oder dunkler Text | colorize |
| F29 | P2 | open | Footer-Links | Tap-Targets nur 16–20px hoch | Mind. 44px | adapt |
| F30 | P2 | open | /impressum Header | Weiß auf Teal 3.1:1 | Dunklerer Header | colorize |
| F23 | P3 | open | Index.tsx h1 | Eyebrow "Willkommen bei inkludly." steht im h1 | Als `<p>` vor das h1 | polish |
| F24 | P3 | open | AppShell.tsx Tab-Labels | Uppercase und weite Laufweite | Sentence case, normale Laufweite | typeset |
| F25 | P3 | open | Footer.tsx Kontakt-E-Mail | Kein `mailto:` | Link und Antwortzeit ergänzen | polish |
| F27 | P3 | open | Index.tsx Marker-Highlight im h1 | Kaum sichtbar | Entfernen | quieter |
| F31 | P3 | open | Landingpage | Kein Skip-Link | "Zum Inhalt springen" | audit |

## Empfohlene Reihenfolge

1. **P0 Hauptweg:** F2, F4 (kleiner Code-Fix), F3 erst nach der Produktentscheidung.
2. **P0 Botschaft:** F1, F20.
3. **Barrierefreiheit:** F11, F12, F26, F28, F13, F16, F15, F29, F31.
4. **Kaputte Navigation:** F6, F19, F18.
5. **Desktop:** F7.
6. **Rest:** P2/P3, danach `/impeccable polish` und eine neue `/impeccable critique` zum Vergleich.

## Offene Fragen an Alex (vor Umsetzung klären)

- Beta-Sperre: Warteliste, offener Signup oder Code mit Erklärung? (betrifft F3)
- Welcher Rollenname gilt einheitlich? Vorschlag: "Betreuer:in" (betrifft F14)
- Welches Logo ist final? (betrifft F9)
