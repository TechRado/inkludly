# inkludly Design-Tokens v1.3 – Spec für inkludly-IT-HEAD

**Stand:** 16.12.2026 · **Version:** 1.3 · **Autor:** inkludly-Design · **Freigabe der Richtung:** Alex, 16.12.2026

### Änderungslog
| Version | Datum | Änderung |
|---|---|---|
| 1.3 | 16.12.2026 | **QC-Befunde zu PR #14:** (1) Neu 9.2.1: `cn()` in `src/lib/utils.ts` mit `extendTailwindMerge` (tailwind-merge 2.6.0, `extend: { classGroups }`). `border-w` (+ Seiten-Gruppen) um `control`, `rule`; `font-size` um alle eigenen Text-Tokens (`display`, `h1`–`h4`, `body-l`, `body`, `body-s`, `label`, `caption`). Zusätzlich aufgenommen, weil sonst Überschreiben nicht greift: `rounded-*` (`card`, `pill`, `chip`, `item`), `shadow-popover`, `duration-*`, `ease-standard`, `z-*`, `animate-pop-in`, Abstände (`gutter`, `section`, `header`, `bottom-nav`), `max-w-layout`/`max-w-measure`. Test mit der echten Datei ausgeführt. (2) 9.3 Button: `asChild` reicht jetzt `onClick`, `aria-busy` und `aria-disabled` an `Slot` weiter (Press-Animation steckt in `className`, ging schon mit). (3) 9.4 `CategoryChip`: optionales `label?: string` ist erlaubt (Entscheidung inkludly-Design), Default = Gruppenlabel aus `careCategories`, sichtbar und zugänglicher Name, Icon bleibt `aria-hidden`. `utils.ts` in Migrationsplan PR 1 (Schritt 3a) und Akzeptanzkriterien ergänzt. |
| 1.2 | 16.12.2026 | Alex hat bestätigt: Icon Neurodivergenz = lucide `Infinity` (Import-Alias `InfinityIcon`). Randfall-Zuordnung bestätigt: `sozial_emotionale_stoerungen` und `lernbehinderungen` → neurodivergence, `fehlbildungen_dysmelien` → physical. |
| 1.1 | 16.12.2026 | **Bedarfsgruppen statt Bedarfskategorien (Entscheidung Alex):** Die vier Farben werden 1:1 den vier DB-Gruppen aus `DIAGNOSIS_CATEGORIES` zugeordnet. Token-Namen folgen den Gruppen-Keys: `--cat-neurodivergence-*` (Violett `#5B4BC4`), `--cat-physical-*` (Beere `#A31F5A`), `--cat-senses-*` (Kupfer `#9C4A10`), `--cat-medical-*` (Petrol `#0B6E75`). Die Kategorien Autismus, Nonverbal/AAC, Mobilität, Sensorik und das neutrale „Weitere Bedarfe“ entfallen. Die Übergangslösung „Gruppe → weitere bzw. nur `autismus_*` → Autismus“ ist damit ersetzt. Neue Icons: `Infinity` (v1.2, vorher `Brain`), `Accessibility`, `Ear`, `HeartPulse`. Helper in `src/lib/careCategories.ts` leiten die Gruppe direkt aus `DIAGNOSIS_CATEGORIES` ab. Farben, Varianten und Kontrastwerte bleiben unverändert. |
| 1.0 | 16.12.2026 | Erste Fassung (Richtung B „Papier“). |
**Repo-Basis (nur gelesen):** TechRado/inkludly, `main` @ `7f95a8b` (15.12.2026) · Vite 5, React 18, Tailwind 3.4, shadcn (style "default", cssVariables), lucide-react 1.8, framer-motion 12.38, canvas-confetti 1.9.4
**Ziel:** Neue Designsprache "Papier" als Token-Schicht einführen, sodass alle shadcn-Komponenten und die App-Shell sie ohne Einzel-Styling übernehmen. Dark Mode wird vorbereitet, aber **nicht** aktiviert.

> Diese Spec ist so geschrieben, dass sie ohne Rückfragen umsetzbar ist. Wo das Repo mehrdeutig ist, steht die Entscheidung unter "Annahmen" (Abschnitt 13). Wenn eine Annahme beim Umsetzen nachweislich falsch ist: die hier beschriebene **Regel** befolgen und im PR-Text vermerken, nicht stoppen.

## Entscheidungen von Alex (verbindlich)

| Thema | Entscheidung |
|---|---|
| Richtung | B "Papier": hell, warmes Papier, Tinte, Editorial |
| Schriften | Instrument Serif (Display/H1/H2) + Hanken Grotesk (alles andere) |
| Bildsprache | Eigene Illustrationen, keine Fotos |
| Aktionsfarbe | Sonnengelb `#FFC83D`, immer mit dunkler Schrift |
| Bedarfsgruppen | Feste Farbe je DB-Gruppe, 1:1 (Entscheidung Alex, v1.1): Neurodivergenz = Violett, Körper = Beere, Sinne = Kupfer, Medizinisch & Komplex = Petrol – wiederkehrend in Filtern, Chips, Profilen. Keine eigenen Kategorien Autismus/AAC/Mobilität/Sensorik, kein „Weitere Bedarfe“. |
| Gründerzeile | "Plattform im Aufbau, von einem Vater gebaut" bleibt als ruhige Textzeile (keine Warn-Pille) |
| Dark Mode | Später; Tokens jetzt semantisch, damit Dark nur Werte tauscht |
| Motion | Lebendig: Scroll-Einblendungen, Mikrointeraktionen, einmaliger Konfetti-Moment (Abschnitt 5) |

## Inhalt
1. Farb-Tokens · 2. Typografie · 3. Abstände, Layout, Radien, Schatten, Linien, z-index · 4. Motion-Tokens und Barrierefreiheit · 5. Motion & Delight · 6. Komponenten-Zustände · 7. Illustrations-Richtlinie · 8. Dark-Mode-Vorbereitung · 9. Code zum Einfügen · 10. Migrationsplan · 11. Akzeptanzkriterien · 12. Suchmuster (rg) · 13. Annahmen

---

## 1. Farb-Tokens

### 1.1 Primitive Palette
Primitive werden **nicht** direkt in Komponenten verwendet, nur über semantische Tokens. Hex ist maßgeblich, HSL ist im shadcn-Format (`H S% L%`, eine Nachkommastelle, Rundungsabweichung ≤ 1/255 je Kanal geprüft).

| Token | Hex | HSL (shadcn-Format) | Einsatz |
|---|---|---|---|
| paper-50 | #FBF9F5 | 40 42.9% 97.3% | Erhöhte Fläche (card, popover) |
| paper-100 | #F5F2EC | 40 31% 94.3% | Seitenhintergrund |
| paper-200 | #ECE7DD | 40 28.3% 89.6% | Vertiefte Fläche, muted, Hover |
| paper-300 | #D6D0C3 | 41.1 18.8% 80.2% | Haarlinien (dekorativ) |
| stone-500 | #7A7F86 | 215 4.7% 50.2% | Feldränder (UI, ≥ 3:1) |
| stone-600 | #555B63 | 214.3 7.6% 36.1% | Sekundärtext |
| stone-400 | #8A8F96 | 215 5.4% 56.5% | Nur Disabled-Text (WCAG-Ausnahme) |
| ink-900 | #15181C | 214.3 14.3% 9.6% | Text, Fokus, starke Linien |
| sun-100 | #FFF3D6 | 42.4 100% 92% | Warn-/Hinweisfläche |
| sun-400 | #FFC83D | 43 100% 62% | Sonnengelb, Aktionsfarbe (nur Fläche) |
| sun-500 | #F5B800 | 45.1 100% 48% | Aktion Hover |
| sun-600 | #E6A700 | 43.6 100% 45.1% | Aktion Active |
| blue-100 | #E4EAF3 | 216 38.5% 92.4% | Info-Fläche |
| blue-800 | #1F3A5F | 214.7 50.8% 24.7% | Link, Info |
| blue-900 | #142744 | 216.3 54.5% 17.3% | Link Hover |
| green-100 | #E1EFE8 | 150 30.4% 91% | Erfolg-Fläche |
| green-700 | #1E6B52 | 160.5 56.2% 26.9% | Erfolg |
| amber-800 | #8A5300 | 36.1 100% 27.1% | Warnung Text/Icon/Rand |
| red-100 | #F9E3E0 | 7.2 67.6% 92.7% | Fehler-Fläche |
| red-700 | #B3261E | 3.2 71.3% 41% | Fehler/destruktiv |
| violet-600 | #5B4BC4 | 247.9 50.6% 53.1% | Gruppe Neurodivergenz & Entwicklung (neurodivergence) |
| petrol-700 | #0B6E75 | 184 82.8% 25.1% | Gruppe Medizinisch & Komplex (medical) |
| berry-700 | #A31F5A | 333.2 68% 38% | Gruppe Körper & Mobilität (physical) |
| copper-700 | #9C4A10 | 24.9 81.4% 33.7% | Gruppe Sinne & Kommunikation (senses) |
| night-950 | #0C0E11 | 216 17.2% 5.7% | Dark: vertiefte Fläche |
| night-900 | #111317 | 220 15% 7.8% | Dark: Hintergrund |
| night-800 | #181B20 | 217.5 14.3% 11% | Dark: erhöhte Fläche |
| night-750 | #20242B | 218.2 14.7% 14.7% | Dark: muted |
| night-700 | #2B3038 | 216.9 13.1% 19.4% | Dark: Haarlinien |
| night-500 | #7D8693 | 215.5 9.2% 53.3% | Dark: Feldränder |
| night-400 | #6B717A | 216 6.6% 44.9% | Dark: Disabled-Text |
| fog-300 | #A9B1BC | 214.7 12.4% 70% | Dark: Sekundärtext |
| fog-50 | #F3F1EC | 42.9 22.6% 93.9% | Dark: Text |
| sun-300 | #FFD466 | 43.1 100% 70% | Dark: Aktion Hover |
| blue-300 | #A9C2EA | 216.9 60.7% 79% | Dark: Link/Info |
| blue-200 | #C8D8F2 | 217.1 61.8% 86.7% | Dark: Link Hover |
| green-300 | #5CC29A | 156.5 45.5% 56.1% | Dark: Erfolg |
| amber-300 | #F2C46B | 39.6 83.9% 68.4% | Dark: Warnung |
| red-300 | #FF8A80 | 4.7 100% 75.1% | Dark: Fehler |
| violet-300 | #ADA2FF | 247.1 100% 81.8% | Dark: neurodivergence |
| petrol-300 | #4FC6CE | 183.8 56.4% 55.9% | Dark: medical |
| berry-300 | #F48BB5 | 336 82.7% 75.1% | Dark: physical |
| copper-300 | #F0A46A | 26 81.7% 67.8% | Dark: senses |

### 1.2 Semantische Tokens
Bestehende shadcn-Namen bleiben erhalten (`--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`, `--sidebar-*`) sowie die Bestands-Tokens `--success/--warning/--info/--danger(-foreground/-muted)` und `--surface-raised/-sunken`. Neu: `--primary-hover/-active/-border`, `--border-strong`, `--link/-hover`, `--disabled/-foreground`, `--destructive-muted`, `--cat-*`.

Wichtig zur Bedeutung:
- `--primary` ist **Sonnengelb und nur Fläche**. `--primary-foreground` ist immer Tinte.
- `--accent` ist in shadcn die **Hover-Fläche** (Ghost/Outline/Menüs), keine Markenfarbe. Textakzent ist `--link`.
- `--warning` ist dunkles Bernstein für Text/Icon/Rand. Gelb wird nie für Warnungen verwendet, damit Warnung und Hauptaktion unterscheidbar bleiben.

| Token (CSS-Variable) | Hell | Dark (vorbereitet) | Hinweis |
|---|---|---|---|
| `--background` | #F5F2EC | #111317 | Seitenhintergrund |
| `--foreground` | #15181C | #F3F1EC | Standardtext |
| `--card` | #FBF9F5 | #181B20 | Erhöhte Fläche (Formulare, Dialoge) |
| `--card-foreground` | #15181C | #F3F1EC |  |
| `--popover` | #FBF9F5 | #181B20 |  |
| `--popover-foreground` | #15181C | #F3F1EC |  |
| `--primary` | #FFC83D | #FFC83D | Sonnengelb, nur als Fläche |
| `--primary-foreground` | #15181C | #15181C | Text auf Gelb, immer dunkel |
| `--primary-hover` | #F5B800 | #FFD466 |  |
| `--primary-active` | #E6A700 | #F5B800 |  |
| `--primary-border` | #15181C | #FFC83D | Rand des Primärbuttons |
| `--secondary` | #ECE7DD | #20242B | Neutrale Fläche (Badge secondary) |
| `--secondary-foreground` | #15181C | #F3F1EC |  |
| `--muted` | #ECE7DD | #20242B |  |
| `--muted-foreground` | #555B63 | #A9B1BC | Sekundärtext, Placeholder |
| `--accent` | #ECE7DD | #20242B | shadcn-Hover-Fläche, KEINE Markenfarbe |
| `--accent-foreground` | #15181C | #F3F1EC |  |
| `--destructive` | #B3261E | #FF8A80 |  |
| `--destructive-foreground` | #FFFFFF | #111317 |  |
| `--destructive-muted` | #F9E3E0 | #3D2D2F |  |
| `--danger` | #B3261E | #FF8A80 | Alias von destructive (Bestand) |
| `--danger-foreground` | #FFFFFF | #111317 |  |
| `--danger-muted` | #F9E3E0 | #3D2D2F |  |
| `--success` | #1E6B52 | #5CC29A |  |
| `--success-foreground` | #FFFFFF | #111317 |  |
| `--success-muted` | #E1EFE8 | #233634 |  |
| `--warning` | #8A5300 | #F2C46B | Text/Icon/Rand, nie Gelb |
| `--warning-foreground` | #FFFFFF | #111317 |  |
| `--warning-muted` | #FFF3D6 | #3B362C |  |
| `--info` | #1F3A5F | #A9C2EA |  |
| `--info-foreground` | #FFFFFF | #111317 |  |
| `--info-muted` | #E4EAF3 | #2F3640 |  |
| `--surface-raised` | #FBF9F5 | #181B20 |  |
| `--surface-sunken` | #ECE7DD | #0C0E11 |  |
| `--border` | #D6D0C3 | #2B3038 | Haarlinie, dekorativ |
| `--border-strong` | #15181C | #F3F1EC | Sektionslinien, aktive Tabs |
| `--input` | #7A7F86 | #7D8693 | Rand von Feldern/Checkbox (≥ 3:1) |
| `--ring` | #15181C | #FFC83D | Fokus-Ring |
| `--link` | #1F3A5F | #A9C2EA | Links, Textakzent |
| `--link-hover` | #142744 | #C8D8F2 |  |
| `--disabled` | #ECE7DD | #20242B |  |
| `--disabled-foreground` | #8A8F96 | #6B717A | WCAG-Ausnahme für deaktivierte Elemente |
| `--cat-neurodivergence` | #5B4BC4 | #ADA2FF | Text/Icon auf hell |
| `--cat-neurodivergence-foreground` | #FFFFFF | #111317 | Text auf gefüllter Gruppe |
| `--cat-neurodivergence-subtle` | #E3DEE7 | #303144 | Fläche |
| `--cat-neurodivergence-border` | #5B4BC4 | #ADA2FF | Rand |
| `--cat-medical` | #0B6E75 | #4FC6CE | Text/Icon auf hell |
| `--cat-medical-foreground` | #FFFFFF | #111317 | Text auf gefüllter Gruppe |
| `--cat-medical-subtle` | #D9E2DE | #21363C | Fläche |
| `--cat-medical-border` | #0B6E75 | #4FC6CE | Rand |
| `--cat-physical` | #A31F5A | #F48BB5 | Text/Icon auf hell |
| `--cat-physical-foreground` | #FFFFFF | #111317 | Text auf gefüllter Gruppe |
| `--cat-physical-subtle` | #EBD9DA | #3B2D38 | Fläche |
| `--cat-physical-border` | #A31F5A | #F48BB5 | Rand |
| `--cat-senses` | #9C4A10 | #F0A46A | Text/Icon auf hell |
| `--cat-senses-foreground` | #FFFFFF | #111317 | Text auf gefüllter Gruppe |
| `--cat-senses-subtle` | #EADED2 | #3B312C | Fläche |
| `--cat-senses-border` | #9C4A10 | #F0A46A | Rand |
| `--sidebar-background` | #FBF9F5 | #181B20 |  |
| `--sidebar-foreground` | #15181C | #F3F1EC |  |
| `--sidebar-primary` | #15181C | #F3F1EC |  |
| `--sidebar-primary-foreground` | #FBF9F5 | #111317 |  |
| `--sidebar-accent` | #ECE7DD | #20242B |  |
| `--sidebar-accent-foreground` | #15181C | #F3F1EC |  |
| `--sidebar-border` | #D6D0C3 | #2B3038 |  |
| `--sidebar-ring` | #15181C | #FFC83D |  |

Zusätzlich bleiben bis PR 7 als **DEPRECATED-Aliase** bestehen (Bestandsnutzung, danach löschen): `--trust` → link-Werte, `--sage` → success-Werte, `--warm` → warning-Werte. Entfernt werden sofort: `--hero-gradient`, `--card-shadow`, `--card-hover-shadow`, `--rainbow-*`, `--font-handwritten`.

### 1.3 Bedarfsgruppen (DB-Gruppen aus `src/lib/diagnosisCategories.ts`)
| DB-Gruppen-Key | Label (wie im Repo) | Farbe hell | Fläche hell | Farbe dark | Icon (lucide-react 1.8) | Form-Marker |
|---|---|---|---|---|---|---|
| `neurodivergence` | Neurodivergenz & Entwicklung | #5B4BC4 | #E3DEE7 | #ADA2FF | `Infinity` | Kreis |
| `physical` | Körper & Mobilität | #A31F5A | #EBD9DA | #F48BB5 | `Accessibility` | Raute |
| `senses` | Sinne & Kommunikation | #9C4A10 | #EADED2 | #F0A46A | `Ear` | Dreieck |
| `medical` | Medizinisch & Komplex | #0B6E75 | #D9E2DE | #4FC6CE | `HeartPulse` | Quadrat |

Token-Präfix je Gruppe: `--cat-<gruppen-key>`, Tailwind `cat-<gruppen-key>` (z. B. `bg-cat-physical-subtle`, `text-cat-senses`). Die Gruppen-Keys sind die `id`-Werte in `DIAGNOSIS_CATEGORIES` (`src/lib/diagnosisCategories.ts`, Zeilen 26, 107, 161, 200). Die Labels oben sind die Repo-Labels; Alex nennt die Gruppen kurz „Neurodivergenz“, „Körper“, „Sinne“, „Medizinisch & Komplex“.

Regeln:
- Eine Gruppe wird **nie nur über Farbe** unterschieden: immer **Label + eigenes Icon** (bei sehr kleinen Markern ≤ 12 px: Label + **Form-Marker**).
- Jeder Bedarf (`care_need_type`) erbt Farbe, Icon und Form seiner Gruppe. Einzelne Bedarfe bekommen keine eigene Farbe.
- Je Gruppe vier Tokens: `--cat-<id>` (Text/Icon auf hell), `--cat-<id>-subtle` (Fläche), `--cat-<id>-border` (Rand), `--cat-<id>-foreground` (Text auf gefüllter Gruppe, ausgewählter Chip).
- Gruppen-Farben nur für Bedarfe. Nie für Status (Erfolg/Fehler), nie für Buttons, nie als Dekor ohne Bezug, mit einer Ausnahme: die Spektrum-Linie (`.spectrum-rule`) als Markenzeichen, `aria-hidden`.
- Es gibt **keine** neutrale Gruppe „Weitere Bedarfe“. Jeder Bedarf gehört zu genau einer der vier Gruppen (Ausnahmen siehe Helper, Abschnitt 9.4).

### 1.4 Kontraste (WCAG 2.2 AA, berechnet nach WCAG-2.x-Formel)
**Text (≥ 4,5 : 1)** – jedes Text/Hintergrund-Paar, das in Komponenten vorkommt:

| Paar | Hell | Dark (vorbereitet) | Soll | Ergebnis |
|---|---|---|---|---|
| foreground auf background | 15,94 : 1 | 16,47 : 1 | 4,5 : 1 | besteht |
| foreground auf card | 16,93 : 1 | 15,29 : 1 | 4,5 : 1 | besteht |
| foreground auf muted | 14,45 : 1 | 13,79 : 1 | 4,5 : 1 | besteht |
| card-foreground auf card | 16,93 : 1 | 15,29 : 1 | 4,5 : 1 | besteht |
| popover-foreground auf popover | 16,93 : 1 | 15,29 : 1 | 4,5 : 1 | besteht |
| secondary-foreground auf secondary | 14,45 : 1 | 13,79 : 1 | 4,5 : 1 | besteht |
| accent-foreground auf accent | 14,45 : 1 | 13,79 : 1 | 4,5 : 1 | besteht |
| muted-foreground auf background | 6,14 : 1 | 8,59 : 1 | 4,5 : 1 | besteht |
| muted-foreground auf card | 6,52 : 1 | 7,98 : 1 | 4,5 : 1 | besteht |
| muted-foreground auf muted | 5,56 : 1 | 7,19 : 1 | 4,5 : 1 | besteht |
| primary-foreground auf primary | 11,52 : 1 | 11,52 : 1 | 4,5 : 1 | besteht |
| primary-foreground auf primary-hover | 9,95 : 1 | 12,60 : 1 | 4,5 : 1 | besteht |
| primary-foreground auf primary-active | 8,39 : 1 | 9,95 : 1 | 4,5 : 1 | besteht |
| link auf background | 10,28 : 1 | 10,26 : 1 | 4,5 : 1 | besteht |
| link auf card | 10,92 : 1 | 9,53 : 1 | 4,5 : 1 | besteht |
| link auf muted | 9,32 : 1 | 8,60 : 1 | 4,5 : 1 | besteht |
| link-hover auf background | 13,39 : 1 | 12,89 : 1 | 4,5 : 1 | besteht |
| destructive auf background | 5,85 : 1 | 8,15 : 1 | 4,5 : 1 | besteht |
| destructive auf card | 6,22 : 1 | 7,56 : 1 | 4,5 : 1 | besteht |
| destructive auf destructive-muted | 5,32 : 1 | 5,70 : 1 | 4,5 : 1 | besteht |
| destructive-foreground auf destructive | 6,54 : 1 | 8,15 : 1 | 4,5 : 1 | besteht |
| success auf background | 5,73 : 1 | 8,53 : 1 | 4,5 : 1 | besteht |
| success auf card | 6,09 : 1 | 7,92 : 1 | 4,5 : 1 | besteht |
| success auf success-muted | 5,40 : 1 | 5,85 : 1 | 4,5 : 1 | besteht |
| success-foreground auf success | 6,40 : 1 | 8,53 : 1 | 4,5 : 1 | besteht |
| warning auf background | 5,66 : 1 | 11,41 : 1 | 4,5 : 1 | besteht |
| warning auf card | 6,02 : 1 | 10,59 : 1 | 4,5 : 1 | besteht |
| warning auf warning-muted | 5,74 : 1 | 7,36 : 1 | 4,5 : 1 | besteht |
| warning-foreground auf warning | 6,33 : 1 | 11,41 : 1 | 4,5 : 1 | besteht |
| info auf background | 10,28 : 1 | 10,26 : 1 | 4,5 : 1 | besteht |
| info auf info-muted | 9,49 : 1 | 6,73 : 1 | 4,5 : 1 | besteht |
| info-foreground auf info | 11,48 : 1 | 10,26 : 1 | 4,5 : 1 | besteht |
| sidebar-foreground auf sidebar-background | 16,93 : 1 | 15,29 : 1 | 4,5 : 1 | besteht |
| sidebar-primary-foreground auf sidebar-primary | 16,93 : 1 | 16,47 : 1 | 4,5 : 1 | besteht |
| cat-neurodivergence auf background | 5,79 : 1 | 8,31 : 1 | 4,5 : 1 | besteht |
| cat-neurodivergence auf card | 6,15 : 1 | 7,72 : 1 | 4,5 : 1 | besteht |
| cat-neurodivergence auf cat-neurodivergence-subtle | 4,89 : 1 | 5,70 : 1 | 4,5 : 1 | besteht |
| cat-neurodivergence-foreground auf cat-neurodivergence | 6,46 : 1 | 8,31 : 1 | 4,5 : 1 | besteht |
| cat-medical auf background | 5,37 : 1 | 9,12 : 1 | 4,5 : 1 | besteht |
| cat-medical auf card | 5,70 : 1 | 8,47 : 1 | 4,5 : 1 | besteht |
| cat-medical auf cat-medical-subtle | 4,54 : 1 | 6,21 : 1 | 4,5 : 1 | besteht |
| cat-medical-foreground auf cat-medical | 6,00 : 1 | 9,12 : 1 | 4,5 : 1 | besteht |
| cat-physical auf background | 6,48 : 1 | 8,15 : 1 | 4,5 : 1 | besteht |
| cat-physical auf card | 6,88 : 1 | 7,57 : 1 | 4,5 : 1 | besteht |
| cat-physical auf cat-physical-subtle | 5,33 : 1 | 5,69 : 1 | 4,5 : 1 | besteht |
| cat-physical-foreground auf cat-physical | 7,24 : 1 | 8,15 : 1 | 4,5 : 1 | besteht |
| cat-senses auf background | 5,53 : 1 | 9,05 : 1 | 4,5 : 1 | besteht |
| cat-senses auf card | 5,87 : 1 | 8,40 : 1 | 4,5 : 1 | besteht |
| cat-senses auf cat-senses-subtle | 4,67 : 1 | 6,15 : 1 | 4,5 : 1 | besteht |
| cat-senses-foreground auf cat-senses | 6,18 : 1 | 9,05 : 1 | 4,5 : 1 | besteht |

**UI-Komponenten und Fokus (≥ 3 : 1)**:

| Paar (UI-Komponente / Fokus) | Hell | Dark (vorbereitet) | Soll | Ergebnis |
|---|---|---|---|---|
| input auf background | 3,61 : 1 | 5,05 : 1 | 3 : 1 | besteht |
| input auf card | 3,83 : 1 | 4,69 : 1 | 3 : 1 | besteht |
| input auf muted | 3,27 : 1 | 4,23 : 1 | 3 : 1 | besteht |
| ring auf background | 15,94 : 1 | 12,03 : 1 | 3 : 1 | besteht |
| ring auf card | 16,93 : 1 | 11,16 : 1 | 3 : 1 | besteht |
| border-strong auf background | 15,94 : 1 | 16,47 : 1 | 3 : 1 | besteht |
| cat-neurodivergence-border auf background | 5,79 : 1 | 8,31 : 1 | 3 : 1 | besteht |
| cat-neurodivergence-border auf card | 6,15 : 1 | 7,72 : 1 | 3 : 1 | besteht |
| cat-medical-border auf background | 5,37 : 1 | 9,12 : 1 | 3 : 1 | besteht |
| cat-medical-border auf card | 5,70 : 1 | 8,47 : 1 | 3 : 1 | besteht |
| cat-physical-border auf background | 6,48 : 1 | 8,15 : 1 | 3 : 1 | besteht |
| cat-physical-border auf card | 6,88 : 1 | 7,57 : 1 | 3 : 1 | besteht |
| cat-senses-border auf background | 5,53 : 1 | 9,05 : 1 | 3 : 1 | besteht |
| cat-senses-border auf card | 5,87 : 1 | 8,40 : 1 | 3 : 1 | besteht |

Der Fokus-Ring hat immer `ring-offset-2` in `--background`. Dadurch grenzt er an die Hintergrundfarbe und nicht an die Buttonfläche, das gilt auch für den gelben Button im Dark Mode.

Sonnengelb #FFC83D auf Papier #F5F2EC: 1,38 : 1. Deshalb ist Gelb **nie Text, nie Icon und nie alleiniger Rand** auf hellem Grund. Der Primärbutton bekommt zusätzlich einen 1,5-px-Rand in `--primary-border` (Tinte, 15,94 : 1), damit seine Form auch ohne Gelb erkennbar ist.

Hinweis Disabled: `--disabled-foreground` (#8A8F96) liegt bewusst unter 4,5 : 1. Deaktivierte Elemente sind nach WCAG 1.4.3 ausgenommen. Deaktivierung braucht trotzdem einen Text-Grund in der Nähe (z. B. "Bitte zuerst Datum wählen").

---

## 2. Typografie

### 2.1 Einbindung (selbst gehostet, keine Lockfile-Änderung)
1. Dateien einmalig aus den Fontsource-Paketen holen, **ohne** sie als Dependency einzutragen:
```bash
cd "$(mktemp -d)"
npm pack @fontsource-variable/hanken-grotesk@5.3.1 @fontsource/instrument-serif@5.3.1
tar xzf fontsource-variable-hanken-grotesk-5.3.1.tgz --one-top-level=hg
tar xzf fontsource-instrument-serif-5.3.1.tgz --one-top-level=is
REPO=/pfad/zum/inkludly   # anpassen
mkdir -p "$REPO/public/fonts"
cp hg/package/files/hanken-grotesk-latin-wght-normal.woff2 \
   hg/package/files/hanken-grotesk-latin-ext-wght-normal.woff2 \
   is/package/files/instrument-serif-latin-400-normal.woff2 \
   is/package/files/instrument-serif-latin-400-italic.woff2 \
   is/package/files/instrument-serif-latin-ext-400-normal.woff2 \
   is/package/files/instrument-serif-latin-ext-400-italic.woff2 \
   "$REPO/public/fonts/"
cp hg/package/LICENSE "$REPO/public/fonts/LICENSE-HankenGrotesk-OFL.txt"
cp is/package/LICENSE "$REPO/public/fonts/LICENSE-InstrumentSerif-OFL.txt"
```
   Geprüft am 16.12.2026: Die Dateinamen existieren in beiden Paketen (v5.3.1). Größen: Hanken latin 34,7 kB, Instrument Serif latin 21,0 kB (normal) und 22,1 kB (italic). Beide Schriften stehen unter SIL Open Font License 1.1.
2. `src/index.css`: Die erste Zeile (`@import url('https://fonts.googleapis.com/...DM+Sans...Inter...Caveat...')`) **löschen**. Die `@font-face`-Blöcke stehen im Code in Abschnitt 9.1.
3. `index.html`, im `<head>` direkt nach `<meta name="viewport" …>`:
```html
<link rel="preload" href="/fonts/hanken-grotesk-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin />
<link rel="preload" href="/fonts/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin />
<meta name="theme-color" content="#F5F2EC" />
```
   Nur diese zwei Dateien vorladen. Italic und latin-ext laden bei Bedarf (unicode-range).
4. `font-display: swap` steht in jedem `@font-face`. Fallback-Stacks: Sans `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial`, Serif `ui-serif, Georgia, "Times New Roman"`.

### 2.2 Skala
Basis 16 px = 1 rem. Fluid über `clamp()` zwischen 390 px und 1440 px Viewport. **Fließtext nie unter 16 px, nichts unter 14 px.**

| Stufe | Tailwind-Klasse | Schrift | Größe mobil → desktop | Zeilenhöhe | Gewicht | Laufweite | Einsatz |
|---|---|---|---|---|---|---|---|
| Display | `font-display text-display` | Instrument Serif | 44 → 88 px | 1,0 | 400 | −0,015em | Hero-Headline, max. 1× pro Seite |
| H1 | `font-display text-h1` (oder `<h1>`) | Instrument Serif | 36 → 60 px | 1,05 | 400 | −0,01em | Seitentitel |
| H2 | `font-display text-h2` (oder `<h2>`) | Instrument Serif | 28 → 44 px | 1,1 | 400 | −0,01em | Sektionstitel, Dialogtitel |
| H3 | `text-h3` | Hanken Grotesk | 20 → 26 px | 1,25 | 600 | −0,005em | Untertitel, Listentitel |
| H4 | `text-h4` | Hanken Grotesk | 18 px | 1,35 | 600 | 0 | Gruppen, Formularabschnitte |
| Body L | `text-body-l` | Hanken Grotesk | 18 → 20 px | 1,55 | 400 | 0 | Hero-Untertitel, Einleitungen |
| Body M | `text-body` / `text-base` | Hanken Grotesk | 16 px | 1,6 | 400 | 0 | Standard-Fließtext, Felder, Buttons |
| Body S | `text-body-s` / `text-sm` | Hanken Grotesk | 15 px | 1,5 | 400 | 0 | Hilfetexte, Meta (kein Fließtext) |
| Label | `text-label` | Hanken Grotesk | 14 px | 1,3 | 600 | 0,01em | Feldlabels, Tags, Tab-Leiste |
| Caption | `text-caption` / `text-xs` | Hanken Grotesk | 14 px | 1,4 | 400 | 0 | Bildunterschrift, Rechtliches |
| Eyebrow | `text-label uppercase tracking-[0.12em]` | Hanken Grotesk | 14 px | 1,3 | 600 | 0,12em | Überzeile über H1 (sparsam) |

Regeln:
- `text-xs` wird in der Config auf **14 px** angehoben, `text-sm` auf **15 px**. Damit verschwinden die rund 670 `text-xs`-Stellen (70 Dateien) automatisch unter die Mindestgröße. Prüfen, ob Layouts brechen (Abschnitt 11).
- Instrument Serif hat nur Gewicht 400. `font-synthesis: none` verhindert Faux-Bold. `font-bold/extrabold` auf `h1/h2` ist wirkungslos und wird in PR 7 entfernt.
- `font-heading` (49 Stellen, 24 Dateien) zeigt künftig auf **Hanken Grotesk**, nicht auf die Serif. So bleibt Bestand ohne Faux-Bold lesbar. Serif nur über `h1/h2` oder `font-display`.
- Italic der Serif nur für **ein** betontes Wort pro Headline (z. B. "*wirklich*"). Hanken Italic wird nicht geladen, also im UI kein Kursiv.
- Zahlen im Pflegebudget-Rechner und in Preisen: `tabular-nums`.
- Zeilenlänge Fließtext: `max-w-measure` (40 rem ≈ 65–75 Zeichen).

---

## 3. Abstände, Layout, Breakpoints, Radien, Schatten, Linien, z-index

**Raster:** 4-px-Basis, bevorzugt 8er-Schritte. Erlaubte Abstände: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120 px (Tailwind `1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 30`). Keine krummen Werte (`p-[13px]`, `gap-7`).

| Token | Wert | Tailwind | Einsatz |
|---|---|---|---|
| `--space-gutter` | 20 → 64 px fluid | `px-gutter` | Seitenrand |
| `--space-section` | 64 → 120 px fluid | `py-section` | Abstand zwischen Sektionen |
| Komponenten innen | 8 / 12 / 16 / 24 px | `gap-2/3/4/6` | Button-Icon 8, Feldgruppe 8, Formularfelder untereinander 24 |
| `--layout-max` | 1360 px | `max-w-layout` / `container` | Max. Inhaltsbreite |
| `--layout-measure` | 640 px | `max-w-measure` | Lesebreite |
| `--header-height` | 64 px | `h-header`, `pt-header` | Top-Header |
| `--bottom-nav-height` | 72 px | `h-bottom-nav`, `pb-bottom-nav` | Tab-Leiste mobil (+ `env(safe-area-inset-bottom)`) |

**Breakpoints:** Tailwind-Standard bleibt: `sm 640`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1536`. Container: Padding 20 px, ab `md` 32 px, ab `lg` 64 px. Max 1360 px. Mobile first; Hauptzielgerät 390 × 844.

**Raster-Layout:** Mobil 1 Spalte. Ab `md` 8 Spalten, ab `lg` 12 Spalten, Gutter 24 px (`gap-6`). Inhalte asymmetrisch setzen (z. B. Text 7/12, Illustration 5/12), keine gleichförmigen 3er-Kartenreihen.

**Radien (3 Stufen):**
| Stufe | Wert | Klasse | Einsatz |
|---|---|---|---|
| sm | 2 px | `rounded-sm` | Checkbox, Tags/Badges |
| md | 4 px | `rounded-md` | Buttons, Felder, Chips, Selects |
| lg | 8 px | `rounded-lg` | Dialoge, Sheets, Popover, Card (Bestand) |
| full | rund | `rounded-full` | **nur** Avatare, Radio, Form-Marker, Erfolgs-Kreis |

`rounded-xl/2xl/3xl` und `rounded-card/pill/chip/item` werden in der Config auf 8 bzw. 4 px umgebogen (Übergang) und in PR 7 ersetzt.

**Schatten:** Standard ist **kein Schatten**. `shadow-sm … shadow-2xl` werden in der Config auf `none` gesetzt (128 Stellen in 50 Dateien werden sofort flach). Einziger Schatten: `shadow-popover` für schwebende Ebenen (Popover, Dropdown, Select, Tooltip, Dialog, Sheet, Toast). Tiefe entsteht durch Linien und Flächenwechsel (`card` auf `background`).

**Linien:**
| Token | Breite | Farbe | Einsatz |
|---|---|---|---|
| Haarlinie | 1 px (`border`) | `--border` | Listenzeilen, Trenner (dekorativ) |
| Feldrand | 1,5 px (`border-control`) | `--input` (≥ 3 : 1) | Inputs, Checkbox, Radio, Chips, Outline-Button |
| Sektionslinie | 2 px (`border-rule`) | `--border-strong` | Sektionsanfang (`.section-rule`), aktiver Tab, Fehlerfeld |

**z-index:**
| Ebene | Wert | Klasse |
|---|---|---|
| Inhalt | 0 | – |
| Top-Header (sticky) | 20 | `z-header` |
| Bottom-Tab-Leiste | 30 | `z-bottom-nav` |
| Dialog-Overlay | 50 | `z-overlay` |
| Dialog/Sheet/Drawer | 51 | `z-modal` |
| Popover/Select/Dropdown/Tooltip | 60 | `z-popover` (über Modal, damit Selects in Dialogen funktionieren) |
| Toast, Konfetti-Canvas | 70 | `z-toast` |
| Skip-Link | 80 | `z-skip` |

---

## 4. Motion-Tokens und Barrierefreiheit

| Token | Wert | Tailwind | Einsatz |
|---|---|---|---|
| `--motion-duration-instant` | 100 ms | `duration-instant` | Press-Skalierung, Farbwechsel Button |
| `--motion-duration-fast` | 150 ms | `duration-fast` | Hover, Chip-Auswahl, Häkchen, Link-Unterstreichung |
| `--motion-duration-base` | 250 ms | `duration-base` | Akkordeon, Tabs, Dialog öffnen |
| `--motion-duration-reveal` | 500 ms | `duration-reveal` | Scroll-Einblendung (Spanne 400–600 ms) |
| `--motion-duration-celebrate` | 1300 ms | – | Konfetti gesamt (< 1,5 s) |
| `--motion-ease-standard` | cubic-bezier(0.2, 0, 0, 1) | `ease-standard` | Zustandswechsel |
| `--motion-ease-out` | cubic-bezier(0.16, 1, 0.3, 1) | `ease-out` | Einblenden, Erscheinen |
| `--motion-ease-in` | cubic-bezier(0.4, 0, 1, 1) | `ease-in` | Ausblenden |
| `--motion-distance-reveal` | 20 px (mobil 16 px) | – | Weg der Scroll-Einblendung |
| `--motion-stagger` | 70 ms, max. 4 Stufen | – | Staffelung in Gruppen |
| `--motion-scale-press` | 0,97 | `active:scale-[0.97]` | Button/Chip-Druck |

Pflichtregeln:
1. **Above the fold startet nichts unsichtbar.** Kein `opacity: 0` als Anfangszustand für Inhalte, die beim Laden im Viewport sind: Hero, Header, erste Sektion, Dialog-Inhalt, Seiteninhalt nach Routenwechsel. Betroffen im Repo: `src/pages/Index.tsx` (Hero mit `initial="hidden"`), `src/components/AnimatedPage.tsx` (`initial: { opacity: 0 }` auf jeder Seite), `src/components/AnimatedList.tsx` (Listen starten mit opacity 0), Tailwind-Keyframes `fade-up/fade-in`.
2. **`prefers-reduced-motion: reduce`** schaltet global alles ab (CSS-Block in 9.1). Zusätzlich framer-motion: `src/App.tsx` den gesamten Baum in `<MotionConfig reducedMotion="user">` hüllen (Import aus "framer-motion").
3. **Nichts blinkt öfter als 3× pro Sekunde** (WCAG 2.3.1). Keine Endlos-Animationen außer Lade-Spinner, der bei reduzierter Bewegung stillsteht (`motion-reduce:animate-none`).
4. **Keine Parallax-Effekte**, kein Scroll-Jacking, kein Auto-Play.
5. Bewegung transportiert nur Zustandswechsel. Inhalte müssen auch ohne Animation vollständig verständlich sein.

---

## 5. Motion & Delight

Ziel (Alex): Die Seite soll lebendig wirken, ruhig und hochwertig, nicht verspielt-kindlich.

### 5.1 Scroll-Einblendungen
**Empfehlung: eigene kleine `Reveal`-Komponente (IntersectionObserver + CSS), nicht framer-motion `whileInView`.**

Begründung:
- **Sichtbar ohne JS:** `whileInView` rendert den Anfangszustand (`opacity: 0`) für *alle* Elemente, auch für die über dem Fold, bis JS gelaufen ist und gemessen hat. `Reveal` versteckt nur Elemente, die beim Mount nachweislich *unterhalb* des Viewports liegen. Above-the-fold kann dadurch technisch nicht versteckt starten.
- **Bundle:** framer-motion ist schon in 36 Dateien im Einsatz, auch in `AppShell.tsx`, und liegt damit ohnehin im Bundle. `Reveal` kostet zusätzlich unter 1 kB und hängt nicht von framer ab. Später lässt sich framer aus dem kritischen Pfad nehmen (eigene Aufgabe, nicht Teil dieser Spec).
- **Reduzierte Bewegung, Druck, kein IO:** Alles wird per CSS sofort sichtbar.

Parameter: `translateY(20px → 0)` (mobil 16 px) + `opacity 0 → 1`, 500 ms, `ease-out`, Staffelung 70 ms für max. 4 Elemente einer Gruppe (danach ohne Verzögerung). Auslösen bei 12 % Sichtbarkeit.

Einsatz:
- Startseite: jede Sektion unterhalb des Hero als `<Reveal as="section">`. Listenzeilen in Gruppen mit `index`.
- Rechner-Ergebnisblock (unterhalb des Formulars).
- **Nicht** in App-Bereichen mit Arbeitslisten (Dashboard, Nachrichten, Buchungen). Dort zählt Geschwindigkeit, also keine Scroll-Einblendung. `AnimatedList` wird dort zu einer normalen Liste.

Code: Abschnitt 9.4 (`src/components/motion/Reveal.tsx`), CSS in 9.1 (`[data-reveal]`).

### 5.2 Mikrointeraktionen
| Element | Interaktion | Umsetzung |
|---|---|---|
| Button (alle Varianten außer link) | Druck: `scale(0.97)`, 100 ms; Hover: Flächenfarbe wechselt (`primary-hover` bzw. `accent`), 100 ms | CSS in `buttonVariants` (Abschnitt 9.3), `motion-reduce:transform-none` |
| Link | Hover: Unterstreichung 1 → 2 px, Farbe `link → link-hover`, 150 ms | `.link` bzw. Button `variant="link"` |
| Gruppen-Chip | Auswahl: Fläche `subtle/card → solid`, Icon wird zum gezeichneten Häkchen (150 ms), Druck 0,97 | `CategoryChip.tsx`, `aria-pressed` |
| Checkbox | Häkchen wird gezeichnet (stroke-dashoffset, 150 ms) | `.check-draw` in `checkbox.tsx` |
| Radio | Punkt springt auf (scale 0,6 → 1, 150 ms) | `animate-pop-in` |
| Switch | Knopf gleitet (150 ms) | `transition-transform duration-fast` |
| Listenzeile (klickbar) | Hover: Fläche `accent`, 150 ms. **Kein** Anheben, kein Schatten | `.list-row hover:bg-accent` |
| Absenden | Button zeigt Spinner + "Wird gesendet …" (`loading`), danach Erfolgszustand | `Button loading` + `SuccessPanel` |
| Erfolg | Kreis mit gezeichnetem Häkchen (400 ms) + Titel + Text | `SuccessPanel.tsx` |
| Fehler | Kein Wackeln. Fehlertext erscheint unter dem Feld/Button, Feldrand 2 px `destructive` | `role="alert"` für Formular-Gesamtfehler |

Verboten: Hover-Anheben (`hover:-translate-y`, `hover:scale-[1.02]`), federnde Dauer-Animationen, `whileTap scale 0.92` in der Tab-Leiste (zu stark, wird 0,97).

### 5.3 Konfetti-Moment: erste abgeschickte Anfrage
**Auslöser** (Formulierung aus dem Repo: "Anfrage senden", "Buchungsanfrage senden", Erfolgsmeldung "Anfrage gesendet"):
| Rolle | Anlass | Datei / Stelle | Key |
|---|---|---|---|
| Eltern | Erste erfolgreich gesendete Buchungsanfrage | `src/components/BookingRequest.tsx` (Erfolgszweig nach `supabase.from("bookings").insert`, heute `toast({ title: "Anfrage gesendet!" … })`) **und** `src/components/SlotBookingDialog.tsx` (heute `toast.success("Anfrage gesendet! …")`) | `first-booking-request` |
| Sitter | Erste bestätigte Buchungsanfrage | `src/components/SitterDashboardView.tsx`, `handleResponse` bei `status === "confirmed"` (heute `toast.success("Termin bestätigt! ✨")`) | `first-booking-confirmed` |

**Bibliothek:** `canvas-confetti` ist **bereits Dependency** (`^1.9.4`, Typen vorhanden). Keine neue Abhängigkeit. Laden per `await import("canvas-confetti")`, damit es nicht im Initial-Bundle landet. Optionen `flat` und `disableForReducedMotion` werden von 1.9.4 unterstützt (in den Typen geprüft).

**Parameter:** 40 Partikel, Streuung 70°, `ticks: 80` (≈ 1,3 s), `flat: true` (kein Flackern), Farben `#FFC83D, #5B4BC4, #0B6E75, #A31F5A, #9C4A10`, Ursprung = Mitte des Absende-Buttons. Canvas ist `pointer-events: none` und blockiert keine Eingabe. Fokus bleibt bzw. geht auf die Hauptaktion.

**Einmaligkeit:** `localStorage`-Key `inkludly:celebrated:<key>:<userId>`, wird **vor** dem Feuern gesetzt. Ist Storage gesperrt, gibt es kein Konfetti.

**Ablauf nach Erfolg (Eltern):**
1. Dialoginhalt wird durch `<SuccessPanel title="Anfrage gesendet" description={sitterName + " wird benachrichtigt. Ihr könnt euch jetzt schreiben."} primaryAction={{ label: "Zur Unterhaltung", … }} secondaryAction={{ label: "Schließen", … }} />` ersetzt.
2. Live-Region (vorher schon im DOM, `role="status" aria-live="polite"`) erhält: "Anfrage gesendet. <Name> wird benachrichtigt."
3. `void celebrateOnce("first-booking-request", user.id, submitRef.current)`.
4. Den bisherigen **Erfolgs-Toast entfernen**, sonst wird der Erfolg doppelt angesagt. Fehler: Inline-Text unter dem Button mit `role="alert"`. Der Fehler-Toast kann zusätzlich bleiben.

**Sitter:** Live-Region "Termin bestätigt. Die Familie wird benachrichtigt.", `celebrateOnce("first-booking-confirmed", user.id, confirmButtonRef.current)`, Toast ohne Emoji ("Termin bestätigt").

**Reduzierte Bewegung:** Kein Konfetti. Das `SuccessPanel` zeigt das Häkchen sofort statisch im Endzustand (globale CSS-Regel). Text und Live-Region bleiben gleich.

**Bestehende Konfetti-Aufrufe:**
- `src/components/WelcomeWizard.tsx` (120 Partikel, alte Farben): **entfernen**. Es gibt genau einen Konfetti-Moment.
- `src/components/SubmittedBillingsList.tsx` (Abrechnung, laut Audit H6 ohnehin zu entfernen): Konfetti-Aufruf entfernen.

Code: Abschnitt 9.5 (`src/lib/celebrate.ts`) und 9.6 (`src/components/SuccessPanel.tsx`).

### 5.4 Akzeptanzkriterien Motion & Delight
- [ ] Startseite mit 6× CPU-Drosselung neu laden: Hero, Header und erste Sektion sind im ersten gemalten Frame sichtbar (Performance-Tab, Screenshots).
- [ ] Sektionen unterhalb des Folds gleiten beim Scrollen herein (16–24 px, 400–600 ms, gestaffelt max. 4).
- [ ] Mit deaktiviertem JavaScript bzw. ohne IntersectionObserver sind alle Inhalte sichtbar.
- [ ] Chrome DevTools → Rendering → "prefers-reduced-motion: reduce": keine Bewegung, kein Konfetti, Häkchen statisch, Spinner steht.
- [ ] Button-Druck sichtbar (0,97), kein Hover-Anheben irgendwo (`rg "hover:-translate-y|hover:scale-" src` → 0 Treffer).
- [ ] Erste Buchungsanfrage eines neuen Eltern-Accounts: Konfetti < 1,5 s, ≤ 40 Partikel, Seite bleibt bedienbar, Screenreader sagt "Anfrage gesendet …" genau einmal (NVDA/VoiceOver).
- [ ] Zweite Anfrage desselben Accounts: kein Konfetti, aber gleiches SuccessPanel und gleiche Ansage.
- [ ] Erste Bestätigung eines Sitter-Accounts: dasselbe mit Key `first-booking-confirmed`.
- [ ] `canvas-confetti` taucht nicht im Initial-Chunk auf (`npx vite build` → separater Chunk).
- [ ] Keine Animation > 3 Blitze/s, keine Parallax.

---

## 6. Komponenten-Zustände

Gilt für alle interaktiven Elemente: **Trefferfläche ≥ 44 × 44 px**, Fokus-Ring `ring-[3px] ring-ring ring-offset-2 ring-offset-background` nur bei `:focus-visible`, Zustände nie nur über Farbe (zusätzlich Icon, Text, Unterstreichung oder Linienstärke).

### 6.1 Button (`src/components/ui/button.tsx`)
| Variante (cva) | Default | Hover | Active | Focus-visible | Disabled | Loading |
|---|---|---|---|---|---|---|
| `default` = Primary | Gelb `primary`, Text Tinte, Rand 1,5 px Tinte | `primary-hover` | `primary-active` + scale 0,97 | Ring Tinte 3 px, Offset 2 px | `disabled`-Fläche, `disabled-foreground`, kein Rand | Spinner + Label "Wird gesendet …", `aria-busy`, fokussierbar, keine Aktion |
| `secondary` | transparent, Rand 1,5 px Tinte, Text Tinte | `accent`-Fläche | `surface-sunken` + 0,97 | wie oben | wie oben | wie oben |
| `outline` (Werkzeug) | `card`, Rand `input` | `accent` | `surface-sunken` + 0,97 | wie oben | wie oben | wie oben |
| `ghost` | transparent, kein Rand | `accent` | `surface-sunken` + 0,97 | wie oben | Text `disabled-foreground` | wie oben |
| `link` | `link`, unterstrichen 1 px | `link-hover`, 2 px | – | wie oben | Text `disabled-foreground` | – |
| `destructive` | `destructive`, Text weiß | 90 % | 0,97 | wie oben | wie oben | wie oben |

Größen: `default` 48 px, `sm` 44 px (Minimum), `lg` 56 px (Hero/CTA, Text 18 px), `icon` 48 × 48. Icon-only-Buttons brauchen `aria-label`. Pro Screen **höchstens ein** Primary-Button.

### 6.2 Formularfelder (Input, Textarea, Select, Checkbox, Radio, Switch)
| Zustand | Input/Select/Textarea | Checkbox/Radio |
|---|---|---|
| Default | 48 px hoch, `card`, Rand 1,5 px `input`, Text 16 px | 24 px sichtbar, Rand 1,5 px `input`, Treffer 44 px |
| Hover | Rand `foreground` | Rand `foreground` |
| Focus-visible | Rand `foreground` + Ring 3 px | Ring 3 px |
| Gefüllt/Checked | – | Fläche Tinte, Häkchen/Punkt in `background`, animiert |
| Error | Rand **2 px** `destructive`, `aria-invalid="true"`, Fehlertext mit Icon `CircleAlert` darunter (`aria-describedby`) | Rand `destructive`, Fehlertext unter der Gruppe |
| Hint | Hilfetext 15 px `muted-foreground` zwischen Label und Feld (`aria-describedby`) | Hilfetext unter dem Label |
| Disabled | `disabled`-Fläche, Text `disabled-foreground`, `cursor-not-allowed` | dito |
| Pflichtfeld | `*` hinter dem Label (aria-hidden) + `required` am Feld; Erklärung "* Pflichtfeld" einmal oben im Formular | dito |

Label immer sichtbar über dem Feld (kein Placeholder-als-Label). Placeholder nur als Beispiel ("z. B. 40213 Düsseldorf"). Fehler erst bei Blur oder Absenden zeigen, nicht während des Tippens. Für die Registrierung unter 3 Minuten: so wenige Pflichtfelder wie möglich, `autocomplete` setzen (`email`, `new-password`, `given-name`, `postal-code`), passende `inputmode`.

### 6.3 Chip und Gruppen-Tag
| | CategoryChip (interaktiv) | CategoryTag (Anzeige) |
|---|---|---|
| Datei | `src/components/CategoryChip.tsx` (neu) | `src/components/CategoryTag.tsx` (neu) |
| Element | `<button type="button" aria-pressed>` | `<span>` |
| Höhe | min. 44 px | 28–32 px (nicht interaktiv) |
| Default | `card`, Rand 1,5 px Gruppe, Text + Icon in Gruppen-Farbe | `cat-*-subtle`, Rand Gruppe, Text Gruppe |
| Hover | `accent`-Fläche | – |
| Selected | Fläche Gruppe (`solid`), Text `cat-*-foreground`, Icon wird zum Häkchen | – |
| Focus-visible | Ring 3 px | – |
| Inhalt | Icon + Label (+ optional Anzahl in Klammern). `label?: string` optional (v1.3), Default = Gruppenlabel | Icon + Label; `label?: string` optional, Default = Gruppenlabel |

Einsatz: Filter in `SitterSearchFilters.tsx`, Auswahl in `CareNeedsSelector.tsx` / `DiagnosisSelector.tsx` (Gruppenkopf), Anzeige in Profilen (`SitterDetail.tsx`, `SitterProfile.tsx`, `ElternProfile.tsx`, `KindDetail.tsx`) und Suchergebnissen (`SitterCard.tsx`). `SpecializationBadge.tsx` verwendet künftig `Badge variant="outline"` mit Icon statt `badge-trust/sage/warm`.

### 6.4 Card-Ersatz: Sektion und Liste statt Card-Grid
- **Sektion:** `<section className="section-rule">` mit H2 (Serif) und Inhalt, Abstand `py-section`. Kein Kasten, keine Fläche.
- **Liste:** `<ul>` mit `<li className="list-row">` (Haarlinie oben, 20 px vertikal). Klickbare Zeile: ganzer Bereich als `<a>`/`<button>`, `hover:bg-accent`, Pfeil-Icon rechts, Fokus-Ring.
- **Hervorhebung:** eine Zeile mit `bg-card` und Rand `border` (rounded-lg) ist erlaubt, z. B. für das Rechner-Ergebnis. Nie mehr als eine pro Sektion.
- Bestehende `Card` bleibt für Formulare und Dialog-Inhalte nutzbar, aber flach (Abschnitt 9.3). **Verboten:** Raster aus gleichförmigen Karten mit Icon-Kachel (z. B. Index "Was uns wichtig ist").

### 6.5 Tabs (`src/components/ui/tabs.tsx`)
Unterstrichene Tabs statt Pillen-Segment: Leiste mit Haarlinie unten. Trigger min. 44 px hoch, Text `muted-foreground`. Aktiv: Text `foreground`, `font-semibold` + 2-px-Linie `border-strong` unten (doppelte Kodierung). Hover: Text `foreground`. Focus: Ring. Mobil horizontal scrollbar (`overflow-x-auto`), kein Umbruch.

### 6.6 Navigation (`src/components/AppShell.tsx`)
**Top-Header:**
- `bg-gradient-to-r from-emerald-600 to-sky-500` und alle farbigen Schatten/Blur → `bg-background/95 border-b border-border z-header h-header` (sticky).
- Wortmarke "inkludly" in `font-display text-[1.75rem]`, Tinte.
- Header-Buttons: `Button variant="ghost" size="icon"` (48 px) mit `aria-label`.
- Der 3-px-Regenbogenstreifen (Zeile mit `from-rose-400 via-amber-300 …`) **entfällt**. Optional auf der Startseite direkt unter dem Header: `<div className="spectrum-rule" aria-hidden="true" />`.
- Skip-Link als erstes Element: `<a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-skip focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground">Zum Inhalt springen</a>` und `<main id="main">`.

**Bottom-Tab-Leiste (mobil):**
- `bg-white border-slate-100 shadow-[…]` → `bg-card border-t border-border z-bottom-nav`, Höhe 72 px + `pb-[env(safe-area-inset-bottom)]`.
- Item: `min-h-14 min-w-16`, Icon 24 px, Label `text-label` (14 px, **nicht** uppercase, kein `tracking-widest`).
- Inaktiv: `muted-foreground`. **Aktiv:** Text und Icon `foreground`, `font-semibold`, 3-px-Balken `bg-foreground` oben am Item, `aria-current="page"`. Kein grüner Pillen-Hintergrund.
- Druck: CSS `active:scale-[0.97]`. framer `whileTap/animate scale` entfernen.
- Ungelesen-Punkt: 8 px `bg-destructive` + `<span className="sr-only">, ungelesene Nachrichten</span>`.

**Gründerzeile** (Startseite, ersetzt die Amber-Pille in `Index.tsx`): `<p className="text-label text-muted-foreground">Plattform im Aufbau, von einem Vater gebaut.</p>`, ohne Icon, ohne Rahmen, über der Eyebrow bzw. Headline.

---

## 7. Illustrations-Richtlinie
- **Stil:** Eigene Papier-Collage-Illustrationen. Organische, geschnittene Formen mit leichter Papierstruktur, flach, ohne Verläufe und ohne Glanz. Erwachsen und ruhig, nicht kindlich: keine Comicfiguren, keine Maskottchen, keine Herzchen, Sterne, Regenbögen oder Sonnenblumen.
- **Motive:** Abstrakte Formen, Hände, Alltagsgegenstände (Tasse, Kalender, Schuhe, Talker, Rollstuhlrad als Bogenform). Menschen nur stilisiert und ohne Gesichtsdetails. Behinderung nie als Mitleidsmotiv, sondern selbstverständlich.
- **Farben nur aus Tokens:** Papier `#F5F2EC` / `#ECE7DD`, Tinte `#15181C`, Sonnengelb `#FFC83D`, die vier Gruppen-Farben (`#5B4BC4`, `#0B6E75`, `#A31F5A`, `#9C4A10`). Max. 4 Farben pro Illustration plus Papier.
- **Kein Text in Illustrationen.** Bedeutungstragende Inhalte gehören in HTML.
- **Formate:** SVG (bevorzugt, `/src/assets/illustrations/*.svg`, Farben als `currentColor` oder Token-Hex) für Flächenformen. Für Papierstruktur WebP in 2 Breiten (800/1600 px) mit `srcset`, `width/height` gesetzt (kein Layout-Shift). Hero: `loading="eager" fetchpriority="high"`, sonst `loading="lazy"`.
- **Alt-Texte:** Dekorativ → `alt=""` (bei Inline-SVG `aria-hidden="true"`). Inhaltlich → kurzer deutscher Satz (≤ 125 Zeichen), beschreibt Aussage statt Aussehen, ohne "Bild von". Beispiel: `alt="Zwei Hände legen gemeinsam einen Wochenplan"`.
- **Bestand ersetzen:** `src/assets/hero-illustration.jpg`, `Mascot.tsx`, `InclusionDeco.tsx`. Bis eigene Illustrationen vorliegen, stehen dort neutrale Papierflächen (`bg-surface-sunken`) bzw. es entfällt ganz, statt Stock oder KI-Bild mit Menschen.

---

## 8. Dark-Mode-Vorbereitung
- Der `.dark`-Block in `src/index.css` (Abschnitt 9.1) enthält alle semantischen Tokens mit Dark-Werten (Kontraste in 1.4 geprüft). **Nicht aktivieren:** kein ThemeProvider, kein Toggle, `<html>` bekommt keine Klasse.
- `darkMode: ["class"]` in der Tailwind-Config bleibt.
- Komponenten dürfen **keine** Rohfarben (`bg-white`, `text-slate-500`, Hex) und **keine** `dark:`-Varianten enthalten (heute 13 Stellen in 4 Dateien → entfernen). Dark funktioniert ausschließlich über Token-Tausch.
- `src/components/ui/sonner.tsx` nutzt `useTheme()` aus next-themes **ohne Provider**. Damit folgt der Toast dem System-Theme und wird bei dunklem OS dunkel, obwohl die App hell ist. Bis zur Aktivierung: `theme="light"` fest übergeben und `useTheme` entfernen.
- Unterschiede im Dark-Theme: Primary-Rand = Gelb (Tinte wäre unsichtbar), Fokus-Ring = Gelb, Text auf gefüllten Gruppen/Status = dunkel (`--*-foreground` wechselt von Weiß zu `#111317`).
- Smoke-Test (Akzeptanz): In DevTools `document.documentElement.classList.add("dark")` → App-Shell, Formulare, Dialoge, Chips sind lesbar, nichts bleibt weiß oder hellgrau.

---

## 9. Code zum Einfügen

### 9.1 `src/index.css` – vollständig ersetzen
```css
/* ==========================================================================
   inkludly Design-Tokens v1 · Richtung "Papier" · Stand 16.12.2026
   Hex ist maßgeblich, HSL daraus abgeleitet (Abweichung ≤ 1/255 je Kanal).
   Schriften selbst gehostet (/public/fonts), KEIN Google-Fonts-Import mehr.
   ========================================================================== */

@font-face {
  font-family: "Hanken Grotesk";
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url("/fonts/hanken-grotesk-latin-wght-normal.woff2") format("woff2-variations"),
       url("/fonts/hanken-grotesk-latin-wght-normal.woff2") format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: "Hanken Grotesk";
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url("/fonts/hanken-grotesk-latin-ext-wght-normal.woff2") format("woff2-variations"),
       url("/fonts/hanken-grotesk-latin-ext-wght-normal.woff2") format("woff2");
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
}
@font-face {
  font-family: "Instrument Serif";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/instrument-serif-latin-400-normal.woff2") format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: "Instrument Serif";
  font-style: italic;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/instrument-serif-latin-400-italic.woff2") format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
}
@font-face {
  font-family: "Instrument Serif";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/instrument-serif-latin-ext-400-normal.woff2") format("woff2");
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
}
@font-face {
  font-family: "Instrument Serif";
  font-style: italic;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/instrument-serif-latin-ext-400-italic.woff2") format("woff2");
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
}

@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    color-scheme: light;

    /* ---------- Farben (semantisch, shadcn-kompatibel) ---------- */
    --background: 40 31% 94.3%; /* #F5F2EC · Seitenhintergrund */
    --foreground: 214.3 14.3% 9.6%; /* #15181C · Standardtext */
    --card: 40 42.9% 97.3%; /* #FBF9F5 · Erhöhte Fläche (Formulare, Dialoge) */
    --card-foreground: 214.3 14.3% 9.6%; /* #15181C */
    --popover: 40 42.9% 97.3%; /* #FBF9F5 */
    --popover-foreground: 214.3 14.3% 9.6%; /* #15181C */
    --primary: 43 100% 62%; /* #FFC83D · Sonnengelb, nur als Fläche */
    --primary-foreground: 214.3 14.3% 9.6%; /* #15181C · Text auf Gelb, immer dunkel */
    --primary-hover: 45.1 100% 48%; /* #F5B800 */
    --primary-active: 43.6 100% 45.1%; /* #E6A700 */
    --primary-border: 214.3 14.3% 9.6%; /* #15181C · Rand des Primärbuttons */
    --secondary: 40 28.3% 89.6%; /* #ECE7DD · Neutrale Fläche (Badge secondary) */
    --secondary-foreground: 214.3 14.3% 9.6%; /* #15181C */
    --muted: 40 28.3% 89.6%; /* #ECE7DD */
    --muted-foreground: 214.3 7.6% 36.1%; /* #555B63 · Sekundärtext, Placeholder */
    --accent: 40 28.3% 89.6%; /* #ECE7DD · shadcn-Hover-Fläche, KEINE Markenfarbe */
    --accent-foreground: 214.3 14.3% 9.6%; /* #15181C */
    --destructive: 3.2 71.3% 41%; /* #B3261E */
    --destructive-foreground: 0 0% 100%; /* #FFFFFF */
    --destructive-muted: 7.2 67.6% 92.7%; /* #F9E3E0 */
    --danger: 3.2 71.3% 41%; /* #B3261E · Alias von destructive (Bestand) */
    --danger-foreground: 0 0% 100%; /* #FFFFFF */
    --danger-muted: 7.2 67.6% 92.7%; /* #F9E3E0 */
    --success: 160.5 56.2% 26.9%; /* #1E6B52 */
    --success-foreground: 0 0% 100%; /* #FFFFFF */
    --success-muted: 150 30.4% 91%; /* #E1EFE8 */
    --warning: 36.1 100% 27.1%; /* #8A5300 · Text/Icon/Rand, nie Gelb */
    --warning-foreground: 0 0% 100%; /* #FFFFFF */
    --warning-muted: 42.4 100% 92%; /* #FFF3D6 */
    --info: 214.7 50.8% 24.7%; /* #1F3A5F */
    --info-foreground: 0 0% 100%; /* #FFFFFF */
    --info-muted: 216 38.5% 92.4%; /* #E4EAF3 */
    --surface-raised: 40 42.9% 97.3%; /* #FBF9F5 */
    --surface-sunken: 40 28.3% 89.6%; /* #ECE7DD */
    --border: 41.1 18.8% 80.2%; /* #D6D0C3 · Haarlinie, dekorativ */
    --border-strong: 214.3 14.3% 9.6%; /* #15181C · Sektionslinien, aktive Tabs */
    --input: 215 4.7% 50.2%; /* #7A7F86 · Rand von Feldern/Checkbox (≥ 3:1) */
    --ring: 214.3 14.3% 9.6%; /* #15181C · Fokus-Ring */
    --link: 214.7 50.8% 24.7%; /* #1F3A5F · Links, Textakzent */
    --link-hover: 216.3 54.5% 17.3%; /* #142744 */
    --disabled: 40 28.3% 89.6%; /* #ECE7DD */
    --disabled-foreground: 215 5.4% 56.5%; /* #8A8F96 · WCAG-Ausnahme für deaktivierte Elemente */
    --cat-neurodivergence: 247.9 50.6% 53.1%; /* #5B4BC4 · Text/Icon auf hell */
    --cat-neurodivergence-foreground: 0 0% 100%; /* #FFFFFF · Text auf gefüllter Gruppe */
    --cat-neurodivergence-subtle: 273.3 15.8% 88.8%; /* #E3DEE7 · Fläche */
    --cat-neurodivergence-border: 247.9 50.6% 53.1%; /* #5B4BC4 · Rand */
    --cat-medical: 184 82.8% 25.1%; /* #0B6E75 · Text/Icon auf hell */
    --cat-medical-foreground: 0 0% 100%; /* #FFFFFF · Text auf gefüllter Gruppe */
    --cat-medical-subtle: 153.3 13.4% 86.9%; /* #D9E2DE · Fläche */
    --cat-medical-border: 184 82.8% 25.1%; /* #0B6E75 · Rand */
    --cat-physical: 333.2 68% 38%; /* #A31F5A · Text/Icon auf hell */
    --cat-physical-foreground: 0 0% 100%; /* #FFFFFF · Text auf gefüllter Gruppe */
    --cat-physical-subtle: 356.7 31% 88.6%; /* #EBD9DA · Fläche */
    --cat-physical-border: 333.2 68% 38%; /* #A31F5A · Rand */
    --cat-senses: 24.9 81.4% 33.7%; /* #9C4A10 · Text/Icon auf hell */
    --cat-senses-foreground: 0 0% 100%; /* #FFFFFF · Text auf gefüllter Gruppe */
    --cat-senses-subtle: 30 36.4% 87.1%; /* #EADED2 · Fläche */
    --cat-senses-border: 24.9 81.4% 33.7%; /* #9C4A10 · Rand */
    --sidebar-background: 40 42.9% 97.3%; /* #FBF9F5 */
    --sidebar-foreground: 214.3 14.3% 9.6%; /* #15181C */
    --sidebar-primary: 214.3 14.3% 9.6%; /* #15181C */
    --sidebar-primary-foreground: 40 42.9% 97.3%; /* #FBF9F5 */
    --sidebar-accent: 40 28.3% 89.6%; /* #ECE7DD */
    --sidebar-accent-foreground: 214.3 14.3% 9.6%; /* #15181C */
    --sidebar-border: 41.1 18.8% 80.2%; /* #D6D0C3 */
    --sidebar-ring: 214.3 14.3% 9.6%; /* #15181C */
    --trust: 214.7 50.8% 24.7%; /* #1F3A5F · DEPRECATED → link/info */
    --trust-foreground: 0 0% 100%; /* #FFFFFF · DEPRECATED */
    --sage: 160.5 56.2% 26.9%; /* #1E6B52 · DEPRECATED → success */
    --sage-light: 150 30.4% 91%; /* #E1EFE8 · DEPRECATED */
    --sage-foreground: 160.5 56.2% 26.9%; /* #1E6B52 · DEPRECATED */
    --warm: 36.1 100% 27.1%; /* #8A5300 · DEPRECATED → warning */
    --warm-foreground: 36.1 100% 27.1%; /* #8A5300 · DEPRECATED */

    /* ---------- Typografie ---------- */
    --font-sans: "Hanken Grotesk", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    --font-display: "Instrument Serif", ui-serif, Georgia, "Times New Roman", serif;
    --font-heading: var(--font-sans); /* Bestand: 49 x font-heading bleiben gültig, aber ohne Faux-Bold */
    --font-body: var(--font-sans);

    --text-display: clamp(2.75rem, 1.6rem + 5.2vw, 5.5rem);   /* 44 → 88 px */
    --text-h1: clamp(2.25rem, 1.5rem + 3vw, 3.75rem);          /* 36 → 60 px */
    --text-h2: clamp(1.75rem, 1.35rem + 1.6vw, 2.75rem);       /* 28 → 44 px */
    --text-h3: clamp(1.25rem, 1.1rem + 0.6vw, 1.625rem);       /* 20 → 26 px */
    --text-h4: 1.125rem;                                       /* 18 px */
    --text-body-l: clamp(1.125rem, 1.05rem + 0.4vw, 1.25rem);  /* 18 → 20 px */
    --text-body: 1rem;                                         /* 16 px, Minimum Fließtext */
    --text-body-s: 0.9375rem;                                  /* 15 px, nur Meta/Hilfetext */
    --text-label: 0.875rem;                                    /* 14 px */
    --text-caption: 0.875rem;                                  /* 14 px, absolutes Minimum */

    /* ---------- Abstände & Layout ---------- */
    --space-gutter: clamp(1.25rem, 0.5rem + 3vw, 4rem);        /* 20 → 64 px Seitenrand */
    --space-section: clamp(4rem, 2.5rem + 5vw, 7.5rem);        /* 64 → 120 px zwischen Sektionen */
    --layout-max: 85rem;                                       /* 1360 px inkl. Rand */
    --layout-measure: 40rem;                                   /* 640 px Lesebreite */
    --header-height: 4rem;
    --bottom-nav-height: 4.5rem;

    /* ---------- Radien (3 Stufen) ---------- */
    --radius: 0.5rem;   /* lg = 8 px: Dialoge, Sheets, Popover */
    /* md = 4 px: Buttons, Felder, Chips · sm = 2 px: Checkbox, Tags */

    /* ---------- Schatten (nur schwebende Ebenen) ---------- */
    --shadow-popover: 0 12px 32px -12px hsl(var(--foreground) / 0.22), 0 0 0 1px hsl(var(--border));

    /* ---------- Motion ---------- */
    --motion-duration-instant: 100ms;  /* Press, Farbwechsel */
    --motion-duration-fast: 150ms;     /* Hover, Chip, Häkchen */
    --motion-duration-base: 250ms;     /* Akkordeon, Tabs, Dialog */
    --motion-duration-reveal: 500ms;   /* Scroll-Einblendung */
    --motion-duration-celebrate: 1300ms; /* Konfetti gesamt, < 1,5 s */
    --motion-ease-standard: cubic-bezier(0.2, 0, 0, 1);
    --motion-ease-out: cubic-bezier(0.16, 1, 0.3, 1);
    --motion-ease-in: cubic-bezier(0.4, 0, 1, 1);
    --motion-distance-reveal: 20px;    /* mobil 16px, siehe Media Query */
    --motion-stagger: 70ms;            /* max. 4 Stufen = 280 ms */
    --motion-scale-press: 0.97;
  }

  /* Dark Theme: VORBEREITET, NICHT AKTIVIERT. Nur Werte tauschen, keine Komponentenänderung.
     Aktivierung später durch class="dark" auf <html> (darkMode: ["class"] bleibt). */
  .dark {
    color-scheme: dark;
    --background: 220 15% 7.8%; /* #111317 · Seitenhintergrund */
    --foreground: 42.9 22.6% 93.9%; /* #F3F1EC · Standardtext */
    --card: 217.5 14.3% 11%; /* #181B20 · Erhöhte Fläche (Formulare, Dialoge) */
    --card-foreground: 42.9 22.6% 93.9%; /* #F3F1EC */
    --popover: 217.5 14.3% 11%; /* #181B20 */
    --popover-foreground: 42.9 22.6% 93.9%; /* #F3F1EC */
    --primary: 43 100% 62%; /* #FFC83D · Sonnengelb, nur als Fläche */
    --primary-foreground: 214.3 14.3% 9.6%; /* #15181C · Text auf Gelb, immer dunkel */
    --primary-hover: 43.1 100% 70%; /* #FFD466 */
    --primary-active: 45.1 100% 48%; /* #F5B800 */
    --primary-border: 43 100% 62%; /* #FFC83D · Rand des Primärbuttons */
    --secondary: 218.2 14.7% 14.7%; /* #20242B · Neutrale Fläche (Badge secondary) */
    --secondary-foreground: 42.9 22.6% 93.9%; /* #F3F1EC */
    --muted: 218.2 14.7% 14.7%; /* #20242B */
    --muted-foreground: 214.7 12.4% 70%; /* #A9B1BC · Sekundärtext, Placeholder */
    --accent: 218.2 14.7% 14.7%; /* #20242B · shadcn-Hover-Fläche, KEINE Markenfarbe */
    --accent-foreground: 42.9 22.6% 93.9%; /* #F3F1EC */
    --destructive: 4.7 100% 75.1%; /* #FF8A80 */
    --destructive-foreground: 220 15% 7.8%; /* #111317 */
    --destructive-muted: 352.5 15.1% 20.8%; /* #3D2D2F */
    --danger: 4.7 100% 75.1%; /* #FF8A80 · Alias von destructive (Bestand) */
    --danger-foreground: 220 15% 7.8%; /* #111317 */
    --danger-muted: 352.5 15.1% 20.8%; /* #3D2D2F */
    --success: 156.5 45.5% 56.1%; /* #5CC29A */
    --success-foreground: 220 15% 7.8%; /* #111317 */
    --success-muted: 173.7 21.3% 17.5%; /* #233634 */
    --warning: 39.6 83.9% 68.4%; /* #F2C46B · Text/Icon/Rand, nie Gelb */
    --warning-foreground: 220 15% 7.8%; /* #111317 */
    --warning-muted: 40 14.6% 20.2%; /* #3B362C */
    --info: 216.9 60.7% 79%; /* #A9C2EA */
    --info-foreground: 220 15% 7.8%; /* #111317 */
    --info-muted: 215.3 15.3% 21.8%; /* #2F3640 */
    --surface-raised: 217.5 14.3% 11%; /* #181B20 */
    --surface-sunken: 216 17.2% 5.7%; /* #0C0E11 */
    --border: 216.9 13.1% 19.4%; /* #2B3038 · Haarlinie, dekorativ */
    --border-strong: 42.9 22.6% 93.9%; /* #F3F1EC · Sektionslinien, aktive Tabs */
    --input: 215.5 9.2% 53.3%; /* #7D8693 · Rand von Feldern/Checkbox (≥ 3:1) */
    --ring: 43 100% 62%; /* #FFC83D · Fokus-Ring */
    --link: 216.9 60.7% 79%; /* #A9C2EA · Links, Textakzent */
    --link-hover: 217.1 61.8% 86.7%; /* #C8D8F2 */
    --disabled: 218.2 14.7% 14.7%; /* #20242B */
    --disabled-foreground: 216 6.6% 44.9%; /* #6B717A · WCAG-Ausnahme für deaktivierte Elemente */
    --cat-neurodivergence: 247.1 100% 81.8%; /* #ADA2FF · Text/Icon auf hell */
    --cat-neurodivergence-foreground: 220 15% 7.8%; /* #111317 · Text auf gefüllter Gruppe */
    --cat-neurodivergence-subtle: 237 17.2% 22.7%; /* #303144 · Fläche */
    --cat-neurodivergence-border: 247.1 100% 81.8%; /* #ADA2FF · Rand */
    --cat-medical: 183.8 56.4% 55.9%; /* #4FC6CE · Text/Icon auf hell */
    --cat-medical-foreground: 220 15% 7.8%; /* #111317 · Text auf gefüllter Gruppe */
    --cat-medical-subtle: 193.3 29% 18.2%; /* #21363C · Fläche */
    --cat-medical-border: 183.8 56.4% 55.9%; /* #4FC6CE · Rand */
    --cat-physical: 336 82.7% 75.1%; /* #F48BB5 · Text/Icon auf hell */
    --cat-physical-foreground: 220 15% 7.8%; /* #111317 · Text auf gefüllter Gruppe */
    --cat-physical-subtle: 312.9 13.5% 20.4%; /* #3B2D38 · Fläche */
    --cat-physical-border: 336 82.7% 75.1%; /* #F48BB5 · Rand */
    --cat-senses: 26 81.7% 67.8%; /* #F0A46A · Text/Icon auf hell */
    --cat-senses-foreground: 220 15% 7.8%; /* #111317 · Text auf gefüllter Gruppe */
    --cat-senses-subtle: 20 14.6% 20.2%; /* #3B312C · Fläche */
    --cat-senses-border: 26 81.7% 67.8%; /* #F0A46A · Rand */
    --sidebar-background: 217.5 14.3% 11%; /* #181B20 */
    --sidebar-foreground: 42.9 22.6% 93.9%; /* #F3F1EC */
    --sidebar-primary: 42.9 22.6% 93.9%; /* #F3F1EC */
    --sidebar-primary-foreground: 220 15% 7.8%; /* #111317 */
    --sidebar-accent: 218.2 14.7% 14.7%; /* #20242B */
    --sidebar-accent-foreground: 42.9 22.6% 93.9%; /* #F3F1EC */
    --sidebar-border: 216.9 13.1% 19.4%; /* #2B3038 */
    --sidebar-ring: 43 100% 62%; /* #FFC83D */
    --trust: 216.9 60.7% 79%; /* #A9C2EA · DEPRECATED → link/info */
    --trust-foreground: 220 15% 7.8%; /* #111317 · DEPRECATED */
    --sage: 156.5 45.5% 56.1%; /* #5CC29A · DEPRECATED → success */
    --sage-light: 173.7 21.3% 17.5%; /* #233634 · DEPRECATED */
    --sage-foreground: 156.5 45.5% 56.1%; /* #5CC29A · DEPRECATED */
    --warm: 39.6 83.9% 68.4%; /* #F2C46B · DEPRECATED → warning */
    --warm-foreground: 39.6 83.9% 68.4%; /* #F2C46B · DEPRECATED */
    --shadow-popover: 0 12px 32px -12px hsl(0 0% 0% / 0.6), 0 0 0 1px hsl(var(--border));
  }

  @media (max-width: 767px) {
    :root { --motion-distance-reveal: 16px; }
  }

  * { @apply border-border; }

  html { -webkit-text-size-adjust: 100%; }

  body {
    @apply bg-background text-foreground;
    font-family: var(--font-sans);
    font-size: var(--text-body);
    line-height: 1.6;
    font-feature-settings: "kern", "liga", "calt";
    -webkit-font-smoothing: antialiased;
    text-rendering: optimizeLegibility;
  }

  h1, h2 {
    font-family: var(--font-display);
    font-weight: 400;
    font-synthesis: none;      /* Instrument Serif hat nur 400: nie künstlich fett */
    letter-spacing: -0.01em;
    text-wrap: balance;
  }
  h3, h4, h5, h6 {
    font-family: var(--font-sans);
    font-weight: 600;
    text-wrap: balance;
  }

  a { text-underline-offset: 0.2em; text-decoration-thickness: 1px; }

  :focus-visible { outline: 3px solid hsl(var(--ring)); outline-offset: 2px; }

  ::selection { background: hsl(var(--primary)); color: hsl(var(--primary-foreground)); }
}

@layer components {
  /* Fließtext-Link: immer unterstrichen, dunkle Linkfarbe */
  .link {
    color: hsl(var(--link));
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.2em;
    transition: color var(--motion-duration-fast) var(--motion-ease-standard),
                text-decoration-thickness var(--motion-duration-fast) var(--motion-ease-standard);
  }
  .link:hover { color: hsl(var(--link-hover)); text-decoration-thickness: 2px; }

  /* Sektion statt Card: starke Linie oben, viel Luft */
  .section-rule { border-top: 2px solid hsl(var(--border-strong)); padding-top: 1.5rem; }
  /* Listenzeile statt Card-Grid */
  .list-row {
    display: grid; gap: 0.25rem 1rem; padding-block: 1.25rem;
    border-top: 1px solid hsl(var(--border));
    transition: background-color var(--motion-duration-fast) var(--motion-ease-standard);
  }
  .list-row:last-child { border-bottom: 1px solid hsl(var(--border)); }

  /* Signatur: Spektrum-Linie aus 4 harten Segmenten (KEIN Verlauf), rein dekorativ */
  .spectrum-rule {
    height: 4px;
    background: linear-gradient(90deg,
      hsl(var(--cat-neurodivergence)) 0 25%, hsl(var(--cat-medical)) 25% 50%,
      hsl(var(--cat-physical)) 50% 75%, hsl(var(--cat-senses)) 75% 100%);
  }

  /* Scroll-Reveal (siehe Reveal.tsx): Inhalte sind standardmäßig SICHTBAR */
  [data-reveal="pending"] {
    opacity: 0;
    transform: translate3d(0, var(--motion-distance-reveal), 0);
  }
  [data-reveal="shown"] {
    opacity: 1;
    transform: none;
    transition: opacity var(--motion-duration-reveal) var(--motion-ease-out),
                transform var(--motion-duration-reveal) var(--motion-ease-out);
    transition-delay: calc(var(--reveal-index, 0) * var(--motion-stagger));
  }

  /* Animiertes Häkchen (Checkbox, Erfolg) */
  .check-draw path {
    stroke-dasharray: 24;
    stroke-dashoffset: 24;
    animation: check-draw var(--motion-duration-fast) var(--motion-ease-out) forwards;
  }
  .check-draw--slow path { animation-duration: 400ms; }
}

@keyframes check-draw { to { stroke-dashoffset: 0; } }

@layer utilities {
  .tabular-nums { font-variant-numeric: tabular-nums; }
}

/* Reduzierte Bewegung: global alles aus (Animationen enden sofort im Endzustand) */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    transition-delay: 0ms !important;
    scroll-behavior: auto !important;
  }
  [data-reveal] { opacity: 1 !important; transform: none !important; }
}
@media print {
  [data-reveal] { opacity: 1 !important; transform: none !important; }
}
```

### 9.2 `tailwind.config.ts` – vollständig ersetzen
```ts
import type { Config } from "tailwindcss";

const c = (name: string) => "hsl(var(--" + name + "))";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem", lg: "4rem" },
      screens: { "2xl": "1360px" },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        heading: ["var(--font-sans)"], // Bestand, bewusst Sans
        body: ["var(--font-sans)"],
      },
      fontSize: {
        // Bestandsklassen anheben: NICHTS unter 14 px
        xs: ["0.875rem", { lineHeight: "1.35rem" }],   // war 12 px → jetzt 14 px
        sm: ["0.9375rem", { lineHeight: "1.4rem" }],   // war 14 px → jetzt 15 px
        base: ["1rem", { lineHeight: "1.6rem" }],
        // Semantische Stufen
        display: ["var(--text-display)", { lineHeight: "1", letterSpacing: "-0.015em", fontWeight: "400" }],
        h1: ["var(--text-h1)", { lineHeight: "1.05", letterSpacing: "-0.01em", fontWeight: "400" }],
        h2: ["var(--text-h2)", { lineHeight: "1.1", letterSpacing: "-0.01em", fontWeight: "400" }],
        h3: ["var(--text-h3)", { lineHeight: "1.25", letterSpacing: "-0.005em", fontWeight: "600" }],
        h4: ["var(--text-h4)", { lineHeight: "1.35", letterSpacing: "0", fontWeight: "600" }],
        "body-l": ["var(--text-body-l)", { lineHeight: "1.55" }],
        body: ["var(--text-body)", { lineHeight: "1.6" }],
        "body-s": ["var(--text-body-s)", { lineHeight: "1.5" }],
        label: ["var(--text-label)", { lineHeight: "1.3", letterSpacing: "0.01em", fontWeight: "600" }],
        caption: ["var(--text-caption)", { lineHeight: "1.4" }],
      },
      colors: {
        border: { DEFAULT: c("border"), strong: c("border-strong") },
        input: c("input"),
        ring: c("ring"),
        background: c("background"),
        foreground: c("foreground"),
        primary: {
          DEFAULT: c("primary"),
          foreground: c("primary-foreground"),
          hover: c("primary-hover"),
          active: c("primary-active"),
          border: c("primary-border"),
        },
        secondary: { DEFAULT: c("secondary"), foreground: c("secondary-foreground") },
        destructive: { DEFAULT: c("destructive"), foreground: c("destructive-foreground"), muted: c("destructive-muted") },
        muted: { DEFAULT: c("muted"), foreground: c("muted-foreground") },
        accent: { DEFAULT: c("accent"), foreground: c("accent-foreground") },
        popover: { DEFAULT: c("popover"), foreground: c("popover-foreground") },
        card: { DEFAULT: c("card"), foreground: c("card-foreground") },
        link: { DEFAULT: c("link"), hover: c("link-hover") },
        disabled: { DEFAULT: c("disabled"), foreground: c("disabled-foreground") },
        success: { DEFAULT: c("success"), foreground: c("success-foreground"), muted: c("success-muted") },
        warning: { DEFAULT: c("warning"), foreground: c("warning-foreground"), muted: c("warning-muted") },
        info: { DEFAULT: c("info"), foreground: c("info-foreground"), muted: c("info-muted") },
        danger: { DEFAULT: c("danger"), foreground: c("danger-foreground"), muted: c("danger-muted") },
        surface: { raised: c("surface-raised"), sunken: c("surface-sunken") },
        cat: {
          neurodivergence: {
            DEFAULT: "hsl(var(--cat-neurodivergence))",
            foreground: "hsl(var(--cat-neurodivergence-foreground))",
            subtle: "hsl(var(--cat-neurodivergence-subtle))",
            border: "hsl(var(--cat-neurodivergence-border))",
          },
          medical: {
            DEFAULT: "hsl(var(--cat-medical))",
            foreground: "hsl(var(--cat-medical-foreground))",
            subtle: "hsl(var(--cat-medical-subtle))",
            border: "hsl(var(--cat-medical-border))",
          },
          physical: {
            DEFAULT: "hsl(var(--cat-physical))",
            foreground: "hsl(var(--cat-physical-foreground))",
            subtle: "hsl(var(--cat-physical-subtle))",
            border: "hsl(var(--cat-physical-border))",
          },
          senses: {
            DEFAULT: "hsl(var(--cat-senses))",
            foreground: "hsl(var(--cat-senses-foreground))",
            subtle: "hsl(var(--cat-senses-subtle))",
            border: "hsl(var(--cat-senses-border))",
          },
        },
        // DEPRECATED, nur bis PR 7 (Bestandsnutzung), danach löschen:
        trust: { DEFAULT: c("trust"), foreground: c("trust-foreground") },
        sage: { DEFAULT: c("sage"), light: c("sage-light"), foreground: c("sage-foreground") },
        warm: { DEFAULT: c("warm"), foreground: c("warm-foreground") },
        sidebar: {
          DEFAULT: c("sidebar-background"),
          foreground: c("sidebar-foreground"),
          primary: c("sidebar-primary"),
          "primary-foreground": c("sidebar-primary-foreground"),
          accent: c("sidebar-accent"),
          "accent-foreground": c("sidebar-accent-foreground"),
          border: c("sidebar-border"),
          ring: c("sidebar-ring"),
        },
      },
      borderRadius: {
        lg: "var(--radius)", // 8 px
        md: "0.25rem",       // 4 px
        sm: "0.125rem",      // 2 px
        // DEPRECATED Bestand → auf neue Stufen gemappt, in PR 7 ersetzen und löschen:
        card: "var(--radius)",
        pill: "0.25rem",
        chip: "0.25rem",
        item: "0.25rem",
        "2xl": "var(--radius)", // rounded-2xl (sehr häufig) wird zu 8 px
        "3xl": "var(--radius)",
        xl: "var(--radius)",
      },
      borderWidth: { DEFAULT: "1px", control: "1.5px", rule: "2px" },
      boxShadow: {
        // Schatten global neutralisieren; nur schwebende Ebenen nutzen shadow-popover
        sm: "none",
        DEFAULT: "none",
        md: "none",
        lg: "none",
        xl: "none",
        "2xl": "none",
        popover: "var(--shadow-popover)",
      },
      spacing: {
        gutter: "var(--space-gutter)",
        section: "var(--space-section)",
        header: "var(--header-height)",
        "bottom-nav": "var(--bottom-nav-height)",
      },
      maxWidth: {
        layout: "var(--layout-max)",
        measure: "var(--layout-measure)",
      },
      zIndex: {
        header: "20",
        "bottom-nav": "30",
        overlay: "50",
        modal: "51",
        popover: "60", // über Modal, damit Select/Dropdown in Dialogen sichtbar sind
        toast: "70",
        skip: "80",
      },
      transitionDuration: {
        instant: "var(--motion-duration-instant)",
        fast: "var(--motion-duration-fast)",
        base: "var(--motion-duration-base)",
        reveal: "var(--motion-duration-reveal)",
      },
      transitionTimingFunction: {
        standard: "var(--motion-ease-standard)",
        out: "var(--motion-ease-out)",
        in: "var(--motion-ease-in)",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
        "collapsible-down": { from: { height: "0" }, to: { height: "var(--radix-collapsible-content-height)" } },
        "collapsible-up": { from: { height: "var(--radix-collapsible-content-height)" }, to: { height: "0" } },
        "pop-in": { from: { transform: "scale(0.6)" }, to: { transform: "scale(1)" } },
      },
      animation: {
        "accordion-down": "accordion-down var(--motion-duration-base) var(--motion-ease-standard)",
        "accordion-up": "accordion-up var(--motion-duration-base) var(--motion-ease-standard)",
        "collapsible-down": "collapsible-down var(--motion-duration-base) var(--motion-ease-standard)",
        "collapsible-up": "collapsible-up var(--motion-duration-base) var(--motion-ease-standard)",
        "pop-in": "pop-in var(--motion-duration-fast) var(--motion-ease-out)",
        // "fade-up" / "fade-in" ENTFERNT (starteten mit opacity 0)
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
```

### 9.2.1 `src/lib/utils.ts` – `cn()` an die eigenen Tokens anpassen (v1.3, vollständig ersetzen)

**Warum:** `tailwind-merge` (im Repo `^2.6.0`, installiert 2.6.0) kennt nur die Standard-Tokens von Tailwind. Eigene Tokens mit mehrdeutigem Präfix ordnet es falsch zu: `border-control`/`border-rule` landen in der Gruppe *Rahmenfarbe*, `text-body`/`text-h2`/`text-label` … in der Gruppe *Textfarbe*. Steht danach eine Farbklasse, wird der eigene Token gelöscht. Beispiel aus PR #14: `cn("… border-control border-input …")` ergibt `"… border-input …"`, Felder, Checkboxen und Buttons verlieren ihren 1,5-px-Rand (Verstoß gegen WCAG 1.4.11). Andere eigene Tokens (Radien, Schatten, Dauer, z-index, Abstände) werden gar nicht erkannt, dann bleiben beim Überschreiben beide Klassen stehen und die CSS-Reihenfolge entscheidet.

**Regel:** `cn()` wird mit `extendTailwindMerge` erweitert. In v2 lautet die API `extend: { classGroups: { … } }` (nicht `classGroups` direkt auf oberster Ebene, das ist die Form zum kompletten Ersetzen). Keine neue Abhängigkeit, keine Lockfile-Änderung.

```ts
// src/lib/utils.ts – vollständig ersetzen
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Eigene Tokens aus tailwind.config.ts (Abschnitt 9.2), die tailwind-merge sonst
// falsch zuordnet oder nicht kennt.
const BORDER_WIDTHS = ["control", "rule"];                       // borderWidth
const FONT_SIZES = [                                            // fontSize (semantische Stufen)
  "display", "h1", "h2", "h3", "h4", "body-l", "body", "body-s", "label", "caption",
];
const RADII = ["card", "pill", "chip", "item"];                  // borderRadius (deprecated Bestand)
const SPACING = ["gutter", "section", "header", "bottom-nav"];   // spacing
const ROUNDED_SIDES = ["s", "e", "t", "r", "b", "l", "ss", "se", "ee", "es", "tl", "tr", "br", "bl"];
const SPACING_GROUPS = [
  "p", "px", "py", "pt", "pr", "pb", "pl", "ps", "pe",
  "m", "mx", "my", "mt", "mr", "mb", "ml", "ms", "me",
  "gap", "gap-x", "gap-y", "space-x", "space-y",
  "w", "h", "size", "min-w", "min-h", "max-w", "max-h",
  "inset", "inset-x", "inset-y", "top", "right", "bottom", "left", "start", "end", "basis",
];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      // Rahmenbreiten: sonst als Rahmenfarbe gelesen → Rand verschwindet
      "border-w": [{ border: BORDER_WIDTHS }],
      "border-w-x": [{ "border-x": BORDER_WIDTHS }],
      "border-w-y": [{ "border-y": BORDER_WIDTHS }],
      "border-w-t": [{ "border-t": BORDER_WIDTHS }],
      "border-w-r": [{ "border-r": BORDER_WIDTHS }],
      "border-w-b": [{ "border-b": BORDER_WIDTHS }],
      "border-w-l": [{ "border-l": BORDER_WIDTHS }],
      "border-w-s": [{ "border-s": BORDER_WIDTHS }],
      "border-w-e": [{ "border-e": BORDER_WIDTHS }],
      // Schriftgrößen: sonst als Textfarbe gelesen → Größe verschwindet
      "font-size": [{ text: FONT_SIZES }],
      // Nicht erkannte eigene Tokens: Überschreiben funktioniert wieder
      rounded: [{ rounded: RADII }],
      ...Object.fromEntries(ROUNDED_SIDES.map((s) => [`rounded-${s}`, [{ [`rounded-${s}`]: RADII }]])),
      shadow: [{ shadow: ["popover"] }],
      duration: [{ duration: ["instant", "fast", "base", "reveal"] }],
      ease: [{ ease: ["standard"] }], // ease-in / ease-out kennt tailwind-merge schon
      z: [{ z: ["header", "bottom-nav", "overlay", "modal", "popover", "toast", "skip"] }],
      animate: [{ animate: ["pop-in"] }],
      ...Object.fromEntries(SPACING_GROUPS.map((g) => [g, [{ [g]: SPACING }]])),
      "max-w": [{ "max-w": [...SPACING, "layout", "measure"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

Hinweise:
- `fontFamily` (`font-display`, `font-heading`, `font-body`) braucht keine Ergänzung: tailwind-merge behandelt unbekannte `font-*` bereits als Schriftfamilie (`cn("font-display", "font-sans")` → `"font-sans"`, geprüft).
- Farb-Tokens (`text-link`, `bg-surface-raised`, `text-cat-*`, `border-input` …) werden korrekt als Farben erkannt, keine Ergänzung nötig.
- `xs`, `sm`, `base` in `fontSize` sind Standardnamen und schon bekannt.
- Falls später tailwind-merge 3 installiert wird: Die Form `extend: { classGroups }` gilt dort genauso; vor dem Wechsel die Tests unten erneut laufen lassen.

**Test (Node-Skript, Node ≥ 22.18 bzw. 24 wie hier; lädt TypeScript direkt, keine neue Abhängigkeit). Das Skript importiert die echte Datei `src/lib/utils.ts`, deshalb prüft es genau den Code, der ausgeliefert wird:**

```js
// scripts/check-cn.mjs – Aufruf im Repo-Root: node scripts/check-cn.mjs
import { twMerge as defaultTwMerge } from "tailwind-merge";
import { cn } from "../src/lib/utils.ts";

const expect = [
  ["border-control border-ink", "border-control border-ink"],
  ["border-rule border-foreground", "border-rule border-foreground"],
  ["border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule",
   "border-control border-input aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule"],
  ["border-control border-2", "border-2"],
  ["border-x-control border-x-ink", "border-x-control border-x-ink"],
  ["text-body text-foreground", "text-body text-foreground"],
  ["text-label text-muted-foreground", "text-label text-muted-foreground"],
  ["text-body text-h2", "text-h2"],
  ["text-h2 text-body", "text-body"],
  ["text-link text-body", "text-link text-body"],
  ["rounded-card rounded-md", "rounded-md"],
  ["shadow-popover shadow-none", "shadow-none"],
  ["duration-fast duration-200", "duration-200"],
  ["ease-standard ease-out", "ease-out"],
  ["z-popover z-50", "z-50"],
  ["p-gutter p-4", "p-4"],
  ["max-w-layout max-w-2xl", "max-w-2xl"],
];
let failed = 0;
for (const [input, want] of expect) {
  const got = cn(input);
  const ok = got === want;
  if (!ok) failed++;
  console.log(ok ? "OK  " : "FAIL", JSON.stringify(input), "=>", JSON.stringify(got),
    ok ? "" : "(erwartet " + JSON.stringify(want) + ")");
}
// Gegenprobe: ohne Erweiterung gehen Rand und Größe verloren
console.log("vorher (Standard-twMerge):", defaultTwMerge("border-control border-ink"), "|",
  defaultTwMerge("text-body text-foreground"));
console.log(failed ? failed + " Fehler" : "alle " + expect.length + " Prüfungen bestanden");
process.exit(failed ? 1 : 0);
```

**Ergebnis der Prüfung durch inkludly-Design am 16.12.2026** (Kopie von PR #14 `e067f16`, tailwind-merge 2.6.0, Node 24): alle 17 Prüfungen bestanden. Gegenprobe mit dem bisherigen `cn()`: `border-control border-ink` → `border-ink`, `text-body text-foreground` → `text-foreground`. `npx tsc -p tsconfig.app.json --noEmit` ohne Fehler, `npx vitest run` 91/91 grün.

### 9.3 `src/components/ui/button.tsx` – vollständig ersetzen
```tsx
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-sans font-semibold",
    "border-control border-transparent select-none",
    "transition-[background-color,border-color,color,transform] duration-instant ease-standard",
    "active:scale-[0.97] motion-reduce:transform-none motion-reduce:active:scale-100",
    "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:bg-disabled disabled:text-disabled-foreground disabled:border-transparent",
    "[&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        // primary = Sonnengelb + Tinte-Rand
        default: "bg-primary text-primary-foreground border-primary-border hover:bg-primary-hover active:bg-primary-active",
        // secondary = Tinte-Outline auf Papier
        secondary: "bg-transparent text-foreground border-foreground hover:bg-accent active:bg-surface-sunken",
        // outline = neutraler Feldrand (für Werkzeug-Buttons, z. B. Filter öffnen)
        outline: "bg-card text-foreground border-input hover:bg-accent active:bg-surface-sunken",
        ghost: "bg-transparent text-foreground hover:bg-accent active:bg-surface-sunken",
        link: "h-auto min-h-11 px-0 bg-transparent text-link underline underline-offset-[0.2em] decoration-1 hover:text-link-hover hover:decoration-2 active:scale-100",
        destructive: "bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90",
      },
      size: {
        default: "h-12 min-w-11 px-6 text-base",   // 48 px
        sm: "h-11 min-w-11 px-4 text-base",        // 44 px = Minimum
        lg: "h-14 min-w-11 px-8 text-[1.125rem]",  // 56 px, Hero/CTA
        icon: "h-12 w-12",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Zeigt Spinner, setzt aria-busy, blockiert Doppelklick; Label bleibt lesbar */
  loading?: boolean;
  /** Text für Screenreader während loading, z. B. "Wird gesendet" */
  loadingLabel?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, loadingLabel, children, onClick, type, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }), loading && "cursor-progress");
    if (asChild) {
      // onClick wird oben herausgelöst und muss hier ausdrücklich an Slot (→ Kind-Element) gehen.
      // Press-Animation (active:scale) und Fokus-Ring stecken in classes und gehen über className mit.
      return (
        <Slot
          className={classes}
          ref={ref}
          onClick={loading ? undefined : onClick}
          aria-busy={loading || undefined}
          aria-disabled={loading || undefined}
          {...props}
        >
          {children}
        </Slot>
      );
    }
    return (
      <button
        ref={ref}
        className={classes}
        // Während loading fokussierbar bleiben (kein disabled → Fokus springt nicht weg), aber keine Aktion:
        type={loading ? "button" : type}
        onClick={loading ? undefined : onClick}
        aria-busy={loading || undefined}
        aria-disabled={loading || undefined}
        {...props}
      >
        {loading && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
        {loading && loadingLabel ? loadingLabel : children}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
```

Felder, Labels, Select, Popover-Ebenen:
```tsx
// src/components/ui/input.tsx – className-Basis
"flex h-12 w-full rounded-md border-control border-input bg-card px-4 text-base text-foreground " +
"placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-fast ease-standard " +
"hover:border-foreground focus-visible:outline-none focus-visible:border-foreground " +
"focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background " +
"aria-[invalid=true]:border-destructive aria-[invalid=true]:border-rule " +
"disabled:cursor-not-allowed disabled:bg-disabled disabled:text-disabled-foreground disabled:border-transparent " +
"file:border-0 file:bg-transparent file:text-base file:font-semibold file:text-foreground"
// WICHTIG: "md:text-sm" entfernen (16 px verhindert iOS-Zoom und erfüllt Mindestgröße).

// src/components/ui/textarea.tsx – gleiche Basis, aber:
"min-h-[7.5rem] py-3 leading-relaxed" statt "h-12"

// src/components/ui/select.tsx – SelectTrigger: gleiche Basis wie Input + "justify-between [&>span]:line-clamp-1"
//   Chevron: <ChevronDown className="h-5 w-5 text-foreground" aria-hidden="true" /> (opacity-50 entfernen)
// SelectContent / DropdownMenuContent / PopoverContent / HoverCardContent / TooltipContent:
//   "z-50" → "z-popover", "shadow-md"/"shadow-lg" → "shadow-popover", "rounded-md" → "rounded-lg",
//   "bg-popover text-popover-foreground border border-border"
// SelectItem / DropdownMenuItem: "min-h-11 px-3 text-base focus:bg-accent data-[state=checked]:font-semibold"

// src/components/ui/label.tsx – labelVariants:
"text-label text-foreground peer-disabled:cursor-not-allowed peer-disabled:text-disabled-foreground"

// Feld-Muster (in Formularen verwenden, z. B. src/components/FormField.tsx neu):
<div className="grid gap-2">
  <Label htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</Label>
  {hint && <p id={id + "-hint"} className="text-body-s text-muted-foreground">{hint}</p>}
  <Input id={id} aria-describedby={[hint && id + "-hint", error && id + "-error"].filter(Boolean).join(" ") || undefined}
         aria-invalid={error ? true : undefined} required={required} />
  {error && (
    <p id={id + "-error"} className="flex items-start gap-2 text-body-s font-semibold text-destructive">
      <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{error}
    </p>
  )}
</div>
```

Checkbox (vollständig), Radio, Switch:
```tsx
// src/components/ui/checkbox.tsx
import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { cn } from "@/lib/utils";

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      // sichtbar 24 px; Trefferfläche 44 px über das umschließende <label class="flex min-h-11 items-center gap-3">
      "peer relative h-6 w-6 shrink-0 rounded-sm border-control border-input bg-card",
      "transition-colors duration-fast ease-standard hover:border-foreground",
      "data-[state=checked]:bg-foreground data-[state=checked]:border-foreground data-[state=checked]:text-background",
      "aria-[invalid=true]:border-destructive",
      "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      "disabled:cursor-not-allowed disabled:bg-disabled disabled:border-transparent",
      "before:absolute before:-inset-2.5 before:content-['']", // erweitert Trefferfläche auf 44 px
      className,
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center">
      <svg viewBox="0 0 24 24" className="check-draw h-5 w-5" fill="none" stroke="currentColor"
           strokeWidth={3} strokeLinecap="square" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;
export { Checkbox };

// src/components/ui/radio-group.tsx – RadioGroupItem className:
"peer relative aspect-square h-6 w-6 rounded-full border-control border-input bg-card text-foreground " +
"hover:border-foreground data-[state=checked]:border-foreground " +
"focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background " +
"disabled:cursor-not-allowed disabled:bg-disabled before:absolute before:-inset-2.5 before:content-['']"
// Indicator: <span className="block h-3 w-3 rounded-full bg-foreground animate-pop-in" />

// src/components/ui/switch.tsx – Root: "h-7 w-12 border-control border-input data-[state=unchecked]:bg-card data-[state=checked]:bg-foreground data-[state=checked]:border-foreground"
//   Thumb: "h-5 w-5 bg-foreground data-[state=checked]:bg-background data-[state=checked]:translate-x-5 transition-transform duration-fast ease-standard"
//   Trefferfläche: umschließendes <label> mit min-h-11.
```

Tabs, Card, Badge, Dialog-Familie:
```tsx
// src/components/ui/tabs.tsx
// TabsList:
"inline-flex w-full items-end gap-1 overflow-x-auto border-b border-border text-muted-foreground"
// TabsTrigger:
"relative inline-flex min-h-11 items-center justify-center whitespace-nowrap px-4 text-base font-medium " +
"transition-colors duration-fast ease-standard hover:text-foreground " +
"after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-transparent " +
"data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:after:bg-border-strong " +
"focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background " +
"disabled:pointer-events-none disabled:text-disabled-foreground"
// TabsContent: "mt-6 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2"

// src/components/ui/card.tsx (Bestand bleibt nutzbar, aber flach):
// Card:        "rounded-lg border border-border bg-card text-card-foreground"   (kein shadow)
// CardTitle:   "font-sans text-h3"      CardDescription: "text-body-s text-muted-foreground"
// CardHeader/Content/Footer: p-6 → "p-5 md:p-6"

// src/components/ui/badge.tsx – badgeVariants Basis:
"inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-label"
// default: "border-transparent bg-foreground text-background"
// secondary: "border-transparent bg-secondary text-secondary-foreground"
// destructive: "border-transparent bg-destructive-muted text-destructive"
// outline: "border-input text-foreground"
// Badges sind NICHT interaktiv (kein hover). Interaktive Auswahl = CategoryChip.

// dialog.tsx / alert-dialog.tsx / sheet.tsx / drawer.tsx:
// Overlay: "z-50" → "z-overlay", "bg-black/80" → "bg-foreground/50"
// Content: "z-50" → "z-modal", "shadow-lg" → "shadow-popover", "sm:rounded-lg" bleibt (8 px), bg-card
// Close-Button: "absolute right-3 top-3 inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
//   sr-only-Text "Close" → "Schließen"
// DialogTitle: "font-display text-h2"  DialogDescription: "text-body text-muted-foreground"
// toast.tsx / sonner.tsx: z-toast; sonner: theme={"light"} fest setzen (siehe Abschnitt 7).
```

### 9.4 Bedarfsgruppen und Reveal (neue Dateien)
```tsx
// src/lib/careCategories.ts  (NEU)
// Quelle der Gruppen: DIAGNOSIS_CATEGORIES in src/lib/diagnosisCategories.ts
//   id: "neurodivergence" | "physical" | "senses" | "medical" (Zeilen 26, 107, 161, 200)
import { Infinity as InfinityIcon, Accessibility, Ear, HeartPulse, type LucideIcon } from "lucide-react";
import { DIAGNOSIS_CATEGORIES, type DiagnoseItem, type CareNeedType } from "@/lib/diagnosisCategories";

/** = Diagnosegruppe. Keys exakt wie DIAGNOSIS_CATEGORIES[].id */
export type CareGroupId = "neurodivergence" | "physical" | "senses" | "medical";

export interface CareGroup {
  id: CareGroupId;
  label: string;
  icon: LucideIcon;
  shape: "kreis" | "raute" | "dreieck" | "quadrat";
  /** Statische Klassen (Tailwind JIT braucht ausgeschriebene Strings) */
  cls: { text: string; subtle: string; border: string; solid: string };
}

export const CARE_GROUPS: Record<CareGroupId, CareGroup> = {
  neurodivergence: { id: "neurodivergence", label: "Neurodivergenz & Entwicklung", icon: InfinityIcon,  shape: "kreis",
    cls: { text: "text-cat-neurodivergence", subtle: "bg-cat-neurodivergence-subtle", border: "border-cat-neurodivergence-border", solid: "bg-cat-neurodivergence text-cat-neurodivergence-foreground" } },
  physical:        { id: "physical",        label: "Körper & Mobilität",           icon: Accessibility, shape: "raute",
    cls: { text: "text-cat-physical",        subtle: "bg-cat-physical-subtle",        border: "border-cat-physical-border",        solid: "bg-cat-physical text-cat-physical-foreground" } },
  senses:          { id: "senses",          label: "Sinne & Kommunikation",         icon: Ear,           shape: "dreieck",
    cls: { text: "text-cat-senses",          subtle: "bg-cat-senses-subtle",          border: "border-cat-senses-border",          solid: "bg-cat-senses text-cat-senses-foreground" } },
  medical:         { id: "medical",         label: "Medizinisch & Komplex",         icon: HeartPulse,    shape: "quadrat",
    cls: { text: "text-cat-medical",         subtle: "bg-cat-medical-subtle",         border: "border-cat-medical-border",         solid: "bg-cat-medical text-cat-medical-foreground" } },
};

export const CARE_GROUP_ORDER: CareGroupId[] = ["neurodivergence", "physical", "senses", "medical"];

/**
 * Enum-Werte, die in keiner Gruppe von DIAGNOSIS_CATEGORIES stehen (Stand main @ 7f95a8b):
 *   sozial_emotionale_stoerungen  – in careNeedLabels.ts unter „Neurodivergenz & Entwicklung“ kommentiert
 *   fehlbildungen_dysmelien       – in careNeedLabels.ts im Abschnitt Körper gelistet
 *   lernbehinderungen             – dort als „Deprecated (kept for legacy data)“ markiert
 * Zuordnung nur für die Darstellung, keine DB-Änderung.
 */
const UNGROUPED_FALLBACK: Record<string, CareGroupId> = {
  sozial_emotionale_stoerungen: "neurodivergence",
  fehlbildungen_dysmelien: "physical",
  lernbehinderungen: "neurodivergence",
};

function collect(items: DiagnoseItem[], group: CareGroupId, map: Map<string, CareGroupId>) {
  for (const item of items) {
    map.set(item.id, group);
    if (item.children) collect(item.children, group, map);
  }
}

/** care_need_type → Gruppe, aus DIAGNOSIS_CATEGORIES abgeleitet (inkl. Untertypen). */
const NEED_TO_GROUP: Map<string, CareGroupId> = (() => {
  const map = new Map<string, CareGroupId>();
  for (const g of DIAGNOSIS_CATEGORIES) collect(g.items, g.id as CareGroupId, map);
  return map;
})();

/**
 * Liefert die Gruppe eines Bedarfs. Rückgabe null nur für unbekannte Werte
 * (dann ohne Gruppenfarbe rendern: neutrale Badge mit Label, kein Gruppen-Icon).
 */
export function groupForCareNeed(id: CareNeedType | string): CareGroupId | null {
  const key = String(id);
  return NEED_TO_GROUP.get(key) ?? UNGROUPED_FALLBACK[key] ?? null;
}

/** Eindeutige Gruppen einer Bedarfsliste, in CARE_GROUP_ORDER (für Profil-Übersicht). */
export function groupsForCareNeeds(ids: (CareNeedType | string)[]): CareGroupId[] {
  const set = new Set(ids.map(groupForCareNeed).filter((g): g is CareGroupId => g !== null));
  return CARE_GROUP_ORDER.filter((g) => set.has(g));
}

// src/components/CategoryShape.tsx  (NEU, 10 px Form-Marker, aria-hidden, Farbe = currentColor der Gruppe)
// Props: { group: CareGroupId; className?: string } – Form aus CARE_GROUPS[group].shape
// neurodivergence → kreis:   <circle cx="5" cy="5" r="5"/>
// physical        → raute:   <path d="M5 0L10 5L5 10L0 5Z"/>
// senses          → dreieck: <path d="M5 0L10 10H0Z"/>
// medical         → quadrat: <rect width="10" height="10"/>

// src/components/CategoryTag.tsx  (NEU, NICHT interaktiv: Profile, Listen, Suchergebnisse)
// group = DB-Gruppen-Key; label optional = konkreter Bedarf (z. B. "Rollstuhl"), sonst Gruppen-Label.
// Datei- und Komponentennamen "Category*" bleiben aus v1.0 erhalten, inhaltlich sind es Gruppen.
export function CategoryTag({ group, size = "md", label }: { group: CareGroupId; size?: "sm" | "md"; label?: string }) {
  const c = CARE_GROUPS[group];
  const Icon = c.icon;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-sm border px-2 font-semibold",
      size === "sm" ? "min-h-7 text-label" : "min-h-8 text-body-s", c.cls.subtle, c.cls.border, c.cls.text)}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      {label ?? c.label}
    </span>
  );
}

// src/components/CategoryChip.tsx  (NEU, interaktiver Filter-/Auswahl-Chip)
// group = DB-Gruppen-Key (bestimmt Farbe, Icon, Default-Label).
// label?: string (optional, v1.3) = konkreter Bedarf (z. B. "Rollstuhl"). Default: Gruppenlabel
//   CARE_GROUPS[group].label aus src/lib/careCategories.ts.
//   label ist der sichtbare Text UND der zugängliche Name des Buttons (kein aria-label setzen,
//   das den sichtbaren Text überschreiben würde). Icon bzw. Häkchen bleiben aria-hidden="true".
export function CategoryChip({ group, selected, onToggle, count, label }:
  { group: CareGroupId; selected: boolean; onToggle: () => void; count?: number; label?: string }) {
  const c = CARE_GROUPS[group];
  const Icon = c.icon;
  return (
    <button type="button" aria-pressed={selected} onClick={onToggle}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-md border-control px-3 text-base font-semibold",
        "transition-[background-color,border-color,color,transform] duration-fast ease-standard",
        "active:scale-[0.97] motion-reduce:transform-none",
        "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected ? c.cls.solid + " border-transparent" : cn("bg-card", c.cls.border, c.cls.text, "hover:bg-accent"),
      )}>
      {selected
        ? <svg viewBox="0 0 24 24" className="check-draw h-4 w-4" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        : <Icon className="h-4 w-4" aria-hidden="true" />}
      <span>{label ?? c.label}</span>
      {typeof count === "number" && <span className="tabular-nums font-medium">({count})</span>}
    </button>
  );
}
```

```tsx
// src/components/motion/Reveal.tsx  (NEU, ~40 Zeilen, keine Abhängigkeit)
import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  /** Position in einer Gruppe für Staffelung; wird auf max. 4 begrenzt */
  index?: number;
  className?: string;
}

/**
 * Inhalte sind IMMER zuerst sichtbar. Nur Elemente, die beim Mount vollständig
 * unterhalb des Viewports liegen, werden versteckt und beim Hereinscrollen eingeblendet.
 * Ohne JS, ohne IntersectionObserver oder bei reduzierter Bewegung: einfach sichtbar.
 */
export function Reveal({ children, as: Tag = "div", index = 0, className }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return; // above the fold / schon sichtbar → nie verstecken

    el.dataset.reveal = "pending";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.reveal = "shown";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const style = { "--reveal-index": Math.min(index, 4) } as CSSProperties;
  return <Tag ref={ref} className={className} style={style}>{children}</Tag>;
}

// Verwendung:
// <Reveal as="section" className="section-rule">…</Reveal>
// {items.map((item, i) => <Reveal key={item.id} index={i} as="li" className="list-row">…</Reveal>)}
```

### 9.5 `src/lib/celebrate.ts` (neu)
```ts
// src/lib/celebrate.ts  (NEU)
// canvas-confetti ist bereits Dependency (^1.9.4). Dynamisch importieren → nicht im Initial-Bundle.

const COLORS = ["#FFC83D", "#5B4BC4", "#0B6E75", "#A31F5A", "#9C4A10"]; // sun-400 + 4 Bedarfsgruppen
export type CelebrationKey = "first-booking-request" | "first-booking-confirmed";
export type CelebrationResult = "confetti" | "static" | "already-celebrated";

const storageKey = (key: CelebrationKey, userId: string) => "inkludly:celebrated:" + key + ":" + userId;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Feuert höchstens EINMAL pro Nutzer und Anlass. Blockiert nie (fire-and-forget). */
export async function celebrateOnce(
  key: CelebrationKey,
  userId: string,
  origin?: HTMLElement | null,
): Promise<CelebrationResult> {
  try {
    if (localStorage.getItem(storageKey(key, userId))) return "already-celebrated";
    localStorage.setItem(storageKey(key, userId), new Date().toISOString());
  } catch {
    return "already-celebrated"; // Storage gesperrt → lieber nichts feuern
  }
  if (prefersReducedMotion()) return "static";

  try {
    const { default: confetti } = await import("canvas-confetti");
    const r = origin?.getBoundingClientRect();
    confetti({
      particleCount: 40,          // wenige Partikel
      spread: 70,
      startVelocity: 28,
      gravity: 1.1,
      ticks: 80,                  // ≈ 1,3 s bei 60 fps
      scalar: 0.9,
      flat: true,                 // kein Flackern durch Kipp-Schattierung
      colors: COLORS,
      origin: r
        ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight }
        : { x: 0.5, y: 0.6 },
      zIndex: 70,                 // = z-toast; Canvas hat pointer-events: none
      disableForReducedMotion: true,
    });
    return "confetti";
  } catch {
    return "static";
  }
}
```

### 9.6 `src/components/SuccessPanel.tsx` (neu) und Live-Region
```tsx
// src/components/SuccessPanel.tsx  (NEU)
// Ersetzt im Dialog den Formularinhalt nach erfolgreichem Senden.
interface SuccessPanelProps {
  title: string;              // "Anfrage gesendet"
  description: string;        // sitterName + " wird benachrichtigt. Ihr könnt jetzt schreiben."
  primaryAction?: { label: string; onClick: () => void };   // "Zur Unterhaltung"
  secondaryAction?: { label: string; onClick: () => void }; // "Schließen"
}
export function SuccessPanel({ title, description, primaryAction, secondaryAction }: SuccessPanelProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { primaryRef.current?.focus(); }, []);   // Fokus auf Hauptaktion
  return (
    <div className="grid justify-items-start gap-4 py-2">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-success-muted text-success">
        <svg viewBox="0 0 24 24" className="check-draw check-draw--slow h-8 w-8" fill="none"
             stroke="currentColor" strokeWidth={2.5} strokeLinecap="square" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h3 className="font-display text-h2">{title}</h3>
      <p className="text-body text-muted-foreground">{description}</p>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        {primaryAction && <Button ref={primaryRef} onClick={primaryAction.onClick}>{primaryAction.label}</Button>}
        {secondaryAction && <Button variant="secondary" onClick={secondaryAction.onClick}>{secondaryAction.label}</Button>}
      </div>
    </div>
  );
}

// Live-Region: MUSS schon VOR dem Erfolg im DOM sein (sonst wird sie nicht angesagt).
// In BookingRequest.tsx / SlotBookingDialog.tsx / SitterDashboardView.tsx jeweils einmal:
const [status, setStatus] = useState("");
<p role="status" aria-live="polite" className="sr-only">{status}</p>
// nach Erfolg:
setStatus("Anfrage gesendet. " + sitterName + " wird benachrichtigt.");
void celebrateOnce("first-booking-request", user.id, submitButtonRef.current);
```

### 9.7 `src/App.tsx` – MotionConfig
```tsx
import { MotionConfig } from "framer-motion";
// Im Return die bisherige äußerste Komponente umschließen:
<MotionConfig reducedMotion="user">
  {/* bisheriger Baum (QueryClientProvider, TooltipProvider, BrowserRouter …) */}
</MotionConfig>
```

### 9.8 `scripts/check-design.sh` (neu) + `package.json`-Script
```bash
#!/usr/bin/env bash
# scripts/check-design.sh  – Design-Token-Wächter. Exit 1 bei verbotenen Mustern.
# Aufruf: npm run check:design   (package.json: "check:design": "bash scripts/check-design.sh")
set -u
fail=0
check() { # $1 = Beschreibung, $2 = rg-Pattern, weitere Argumente = rg-Optionen
  local desc="$1" pat="$2"; shift 2
  local hits
  hits=$(rg -n --pcre2 "$pat" src index.html "$@" || true)
  if [ -n "$hits" ]; then echo "✗ $desc"; echo "$hits" | head -20; fail=1; else echo "✓ $desc"; fi
}
check "Verläufe (bg-gradient, hero-gradient, rainbow)" 'bg-gradient-to-|hero-gradient|rainbow-' --glob '!src/index.css'
check "Glow/Blur/Glas" 'blur-(sm|md|lg|xl|2xl|3xl)|backdrop-blur'
check "Farbige Schatten" 'shadow-(emerald|sky|rose|amber|violet|teal|black|slate)-'
check "Google Fonts / alte Schriften" 'fonts\.googleapis|DM Sans|"Inter"|'"'"'Inter'"'"'|Caveat|font-handwritten'
check "Pixel-Schriftgrößen < 14px" 'text-\[(9|10|11|12|13)px\]'
check "Tailwind-Rohfarben" '\b(bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|placeholder)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}' --glob '!src/components/ui/chart.tsx'
check "Hex-Farben in TSX" '#[0-9a-fA-F]{6}\b' --glob '*.tsx' --glob '!src/lib/celebrate.ts'
check "Inline-HSL in TSX" 'hsl\((?!var\()' --glob '*.tsx'
check "Startet unsichtbar (opacity 0)" 'initial=\{?\{\s*opacity:\s*0|initial="hidden"|animate-fade-(up|in)' --glob '*.tsx'
check "Emoji in UI-Code" '\p{Extended_Pictographic}' --glob '*.tsx' --glob '!src/pages/Nachrichten.tsx' --glob '!src/components/BookingRequest.tsx' --glob '!src/components/SlotBookingDialog.tsx'
check "Maskottchen/Deko" 'Mascot|InclusionDeco' --glob '*.tsx'
exit $fail
```
In `package.json` unter `"scripts"` ergänzen: `"check:design": "bash scripts/check-design.sh"`. Die Prüfung ist in PR 1–6 informativ und muss ab PR 7 grün sein.

---

## 10. Migrationsplan

Je ein PR pro Schritt, in dieser Reihenfolge. Alex merged. Nach jedem PR muss die App lauffähig bleiben (`npm run dev`, `npx vite build` ohne neue Fehler, `npm run lint` ohne neue Fehler gegenüber `main`). Der Audit-Stand nennt einen kaputten Build (tsx fehlt). Diese Spec darf ihn nicht zusätzlich verschlechtern.

**PR 1 – Token-Schicht und Schriften** (größte Wirkung, kleinste Änderung)
1. `public/fonts/` anlegen (6 woff2 + 2 Lizenzdateien, Abschnitt 2.1).
2. `src/index.css` vollständig durch 9.1 ersetzen (entfernt Google-Fonts-Import, `.hero-gradient`, `.card-elevated`, `.badge-trust/sage/warm`, `.rainbow-*`, `.font-handwritten`).
3. `tailwind.config.ts` vollständig durch 9.2 ersetzen.
3a. `src/lib/utils.ts` vollständig durch 9.2.1 ersetzen (`cn()` mit `extendTailwindMerge`) und `node scripts/check-cn.mjs` ausführen (alle Prüfungen OK). Gehört zwingend zu PR 1, weil sonst ab PR 2 Ränder und Schriftgrößen verschwinden.
4. `index.html`: Preloads + `theme-color` (2.1).
5. `src/App.tsx`: `MotionConfig reducedMotion="user"` (9.7).
6. `src/components/ui/sonner.tsx`: `theme="light"` fest.
7. `scripts/check-design.sh` + npm-Script anlegen.

**PR 2 – shadcn-Komponenten** (`src/components/ui/`)
`button.tsx` (ersetzen), `input.tsx`, `textarea.tsx`, `select.tsx`, `label.tsx`, `checkbox.tsx` (ersetzen), `radio-group.tsx`, `switch.tsx`, `tabs.tsx`, `badge.tsx`, `card.tsx`, `dialog.tsx`, `alert-dialog.tsx`, `sheet.tsx`, `drawer.tsx`, `popover.tsx`, `dropdown-menu.tsx`, `hover-card.tsx`, `tooltip.tsx`, `toast.tsx`, `command.tsx` (z-index/shadow analog), `accordion.tsx` (Trigger min-h-11). Englische sr-only-Texte ("Close") → Deutsch ("Schließen"). Neue Dateien: `src/components/CategoryShape.tsx`, `CategoryTag.tsx`, `CategoryChip.tsx`, `SuccessPanel.tsx`, `src/components/motion/Reveal.tsx`, `src/lib/careCategories.ts`, `src/lib/celebrate.ts`.

**PR 3 – App-Shell und Seiten-Animationen**
`src/components/AppShell.tsx` (Header, Regenbogenstreifen, Tab-Leiste, Skip-Link, `<main id="main">`, Abschnitt 6.6), `src/components/Footer.tsx` (Rohfarben → Tokens, Emoji raus), `src/components/AnimatedPage.tsx` (ohne Animation durchreichen, also `<div className={className}>{children}</div>`; API bleibt), `src/components/AnimatedList.tsx` (ohne opacity-0-Start: `<div className={className}>{children}</div>`).

**PR 4 – Startseite Grundreinigung** (`src/pages/Index.tsx`, `src/components/FounderNote.tsx`)
Amber-Pille → Gründerzeile (6.6). Glow-Blobs (`rose-200/40 … blur-3xl`) löschen. Hero ohne `initial="hidden"`/`fadeUp`. Verlaufskasten der Gründer-Story → `section-rule` + `Quote`-Typo (Serif-Zitat, kein Herz-Icon). Karten "Was uns wichtig ist" → `ul` mit `list-row`. Sektionen unterhalb des Hero in `<Reveal as="section">`. Neue Typo-Klassen (`font-display text-display` für die Headline). **Kein** inhaltlicher Umbau: Das neue Startseiten-Layout kommt als eigene Spec.

**PR 5 – Bedarfsgruppen**
`src/lib/diagnosisCategories.ts`: Felder `icon` (Emoji) und `color` aus `DiagnosisCategory` und `DIAGNOSIS_CATEGORIES` entfernen; Darstellung kommt aus `CARE_GROUPS[category.id]` (`src/lib/careCategories.ts`). Kein zusätzliches Mapping nötig, weil die Gruppen-Keys selbst die Token-Namen sind. Einzelne Bedarfe erhalten ihre Gruppe über `groupForCareNeed(id)`. DB-Enum `care_need_type` bleibt unverändert. `src/components/DiagnosisSelector.tsx` (`COLOR_STYLES` mit sky/amber/violet/rose und `category.color`/`category.icon` → `CARE_GROUPS[category.id].cls` bzw. `.icon`), `src/components/CareNeedsSelector.tsx`, `src/components/SitterSearchFilters.tsx` (Filter als `CategoryChip`), `src/components/SpecializationBadge.tsx`, Profile/Suchergebnisse mit `CategoryTag` (6.3). Tests in `src/lib/diagnosisHierarchy.test.ts` müssen grün bleiben.

**PR 6 – Motion & Delight** (Abschnitt 5)
`src/components/BookingRequest.tsx`, `src/components/SlotBookingDialog.tsx`, `src/components/SitterDashboardView.tsx` (SuccessPanel, Live-Region, `celebrateOnce`, Erfolgs-Toast entfernen), `src/components/WelcomeWizard.tsx` und `src/components/SubmittedBillingsList.tsx` (Konfetti entfernen).

**PR 7 – Rest-Migration Rohfarben, Emoji, Deko** (über alle übrigen Dateien)
- Rohfarben nach Mapping-Tabelle unten ersetzen (heute ca. 1.334 Treffer farbiger Tailwind-Klassen in 56 Dateien, 779 Grau-Klassen in 40 Dateien, 62 Hex-Werte in 23 Dateien, 62 Inline-`hsl(` in 7 Dateien).
- Verläufe (63 in 27 Dateien), Blur/Glas (35 in 10), farbige Schatten, `rounded-2xl/3xl/full` an Buttons/Karten, `rounded-card/pill/chip/item` (64 in 18) ersetzen.
- `text-[9–13px]` (19 in 11 Dateien) → `text-caption`.
- Emoji in UI-Texten entfernen (ca. 200 Emoji-Zeichen in 35 Dateien) bzw. durch lucide-Icons mit `aria-hidden` ersetzen, **außer** dem Datenformat unten.
- `Mascot.tsx`, `Mascot.test.tsx`, `InclusionDeco.tsx` löschen. Nutzungen in `Onboarding.tsx`, `NotFound.tsx`, `Dashboard.tsx`, `SitterDashboardView.tsx` entfernen.
- DEPRECATED-Tokens (`trust/sage/warm`, Radius-Aliase) aus `index.css` und `tailwind.config.ts` löschen.
- `npm run check:design` muss grün sein.
- **Achtung, Datenformat:** Nachrichten werden mit dem Präfix `📅 Neue Buchungsanfrage:` bzw. `📅 Terminanfrage:` gespeichert (`BookingRequest.tsx`, `SlotBookingDialog.tsx`), und `src/pages/Nachrichten.tsx` erkennt Buchungsnachrichten an genau diesem Präfix. **Präfix nicht ändern.** Die Anzeige entfernt ihn schon heute. Änderung nur in einer eigenen Aufgabe mit Datenmigration.

**Mapping Rohfarbe → Token** (Kontext entscheidet; bei Unklarheit die **neutralere** Variante wählen):
| Bestand | Ersatz |
|---|---|
| `bg-white` | `bg-card` (Fläche auf Seite) bzw. `bg-background` (Seite) |
| `bg-slate-50/100`, `bg-gray-50/100` | `bg-muted` / `bg-surface-sunken` |
| `text-slate-800/900`, `text-gray-800/900` | `text-foreground` |
| `text-slate-400…700`, `text-gray-400…700` | `text-muted-foreground` (400/500 heute unter 4,5 : 1!) |
| `border-slate-100/200`, `border-gray-100/200` | `border-border` |
| `border-slate-300+` (Feldränder) | `border-input` |
| emerald/green/teal als **Status** | `success` / `success-muted` |
| emerald/green/teal als **Aktion/CTA** | `Button` default (Gelb) oder `secondary` |
| sky/blue/indigo als Link/Info | `text-link` / `info` / `info-muted` |
| amber/yellow/orange als Hinweis/Warnung | `warning` / `warning-muted` (Text **nie** gelb) |
| rose/red/pink als Fehler/Löschen | `destructive` / `destructive-muted` |
| rose/amber/violet als **Dekor** (Verläufe, Icon-Kacheln, Blobs) | entfernen |
| Farben, die Bedarfe kodieren | `cat-<id>`-Tokens über `CARE_CATEGORIES` |
| `shadow-*` | entfernen (schwebende Ebenen: `shadow-popover`) |
| `rounded-2xl/3xl` an Buttons/Feldern | `rounded-md`; an Dialogen/Containern `rounded-lg` |

---

## 11. Akzeptanzkriterien (Checkliste für den Abschluss)
**Tokens und Schriften**
- [ ] Keine Anfrage an `fonts.googleapis.com`/`fonts.gstatic.com` (Network-Tab). Schriften kommen aus `/fonts/`, 2 Preloads, `font-display: swap`.
- [ ] Headlines (h1/h2) in Instrument Serif, Rest in Hanken Grotesk. Kein Faux-Bold in Serif-Überschriften.
- [ ] Kein sichtbarer Text unter 14 px. Prüf-Snippet in der Konsole auf `/`, `/auth`, `/dashboard`, `/suche` (bzw. vorhandene Routen) ergibt `[]`:
```js
[...document.querySelectorAll("body *")].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14 && e.offsetParent !== null).map(e => e.textContent.trim().slice(0, 40))
```
- [ ] Fließtext ≥ 16 px. Inputs 16 px auf allen Breakpoints (kein iOS-Zoom).

**Farbe und Kontrast**
- [ ] axe DevTools: 0 Fehler "color-contrast" auf Startseite, Login/Registrierung, Suche, Profil, Buchungsdialog.
- [ ] Lighthouse Barrierefreiheit ≥ 95 auf Startseite und Registrierung (mobil).
- [ ] Gelb kommt nirgends als Text- oder Icon-Farbe auf hellem Grund vor.
- [ ] Jede Bedarfskategorie erscheint mit Label + Icon. Chips haben `aria-pressed`.

**Bedienung**
- [ ] Alle interaktiven Elemente ≥ 44 × 44 px (Stichprobe Tab-Leiste, Header-Icons, Chips, Checkbox mit Label, Dialog-Schließen).
- [ ] Tastatur: Fokus-Ring auf jedem interaktiven Element sichtbar (3 px, Offset 2 px). Skip-Link funktioniert. Kein Fokusverlust beim Absenden.
- [ ] Selects/Dropdowns in Dialogen öffnen sichtbar über dem Dialog (z-popover).

**Look**
- [ ] `npm run check:design` grün (nach PR 7).
- [ ] Keine Verläufe (außer `.spectrum-rule` mit harten Stops), keine Glow-Blobs, kein Glas, keine Schatten außer auf schwebenden Ebenen.
- [ ] Kein Maskottchen, keine Emoji-Icons, keine Handschrift-Schrift.
- [ ] Header Papier/Tinte, Tab-Leiste ohne grüne Pille, Gründerzeile als ruhiger Text.

**Motion:** alle Punkte aus 5.4.

**Dark-Vorbereitung**
- [ ] `.dark`-Block vorhanden, nicht aktiv. Smoke-Test aus Abschnitt 8 bestanden. `rg "dark:" src` → 0 Treffer. Sonner fest auf `light`.

**cn() / tailwind-merge (v1.3)**
- [ ] `src/lib/utils.ts` nutzt `extendTailwindMerge`. `node scripts/check-cn.mjs` (9.2.1): alle Prüfungen OK.
- [ ] Im Browser: Input, Textarea, Select, Checkbox und Buttons haben sichtbar ihren Rand (1,5 px); ungültige Felder zeigen roten Rand **und** 2 px Breite.
- [ ] `<Button asChild onClick={…}><a …></a></Button>`: Klick löst `onClick` aus.

**Regression**
- [ ] `npx vite build` und `npm run lint` ohne neue Fehler. Bestehende Tests (`npx vitest run`) grün.
- [ ] Screenshots vorher/nachher (390 px und 1440 px) von Startseite, Auth, Dashboard, Suche, Sitter-Detail im PR.

---

## 12. Suchmuster für IT-HEAD (rg)
```bash
# Verläufe, Glow, Glas, Schatten
rg -n "bg-gradient-to-|hero-gradient|rainbow-" src
rg -n "blur-(sm|md|lg|xl|2xl|3xl)|backdrop-blur" src
rg -n "shadow-(sm|md|lg|xl|2xl|\[)|shadow-[a-z]+-[0-9]{3}" src
# Rundungen
rg -n "rounded-(2xl|3xl|card|pill|chip|item)" src
rg -n "rounded-full" src --glob '*.tsx'          # nur Avatar/Radio/Marker/Erfolgskreis behalten
# Schriften
rg -n "fonts\.googleapis|DM Sans|Inter|Caveat|font-handwritten" src index.html
rg -n "font-heading|font-body" src               # bleiben gültig (Sans), bei h1/h2 entfernen
rg -n "font-(bold|extrabold|black)" src --glob '*.tsx' | rg "<h[12]"   # Faux-Bold-Versuche an Serif
rg -n "text-\[(9|10|11|12|13)px\]" src
rg -n "uppercase.*tracking-widest|tracking-widest.*uppercase" src
# Rohfarben / Hex / HSL
rg -n --pcre2 "\b(bg|text|border|ring|fill|stroke|from|via|to)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}" src
rg -n "\b(bg|text)-white\b|\bbg-black" src --glob '*.tsx'
rg -n "#[0-9a-fA-F]{6}\b" src --glob '*.tsx'
rg -n --pcre2 "hsl\((?!var\()" src --glob '*.tsx'
rg -n "dark:" src
# Deprecated Tokens/Klassen
rg -n "(text|bg|border)-(trust|sage|warm)|badge-(trust|sage|warm)|card-elevated" src
# Animationen, die unsichtbar starten / Hover-Anheben
rg -n --pcre2 "initial=\{?\{\s*opacity:\s*0|initial=\"hidden\"|animate-fade-(up|in)|whileInView" src
rg -n "hover:-translate-y|hover:scale-|whileTap" src
# Emoji (UI), Maskottchen, Konfetti
rg -n --pcre2 "\p{Extended_Pictographic}" src --glob '*.tsx' --glob '*.ts'
rg -n "Mascot|InclusionDeco" src
rg -n "canvas-confetti|confetti\(" src
# Bedarfsgruppen
rg -n "DIAGNOSIS_CATEGORIES|COLOR_STYLES|category\.color|category\.icon" src
# Touch-Ziele (zu klein)
rg -n "\bh-(6|7|8|9|10)\b.*(onClick|<button|<Button)|size=\"sm\"" src --glob '*.tsx'
```

---

## 13. Annahmen (bitte bei Abweichung im PR vermerken)
1. **Sonnengelb = `#FFC83D`** (aus dem Moodboard, Richtung C). Alex hat für Richtung B Sonnengelb als Aktionsfarbe gewählt. Das Safran `#F0B323` aus dem B-Stilbrett entfällt.
2. **Gruppen-Farben** (Zuordnung von Alex, v1.1), nicht 1:1 aus dem Stilbrett B: Terrakotta und Wald würden mit Fehler-Rot und Erfolgs-Grün verwechselt. Deshalb Neurodivergenz Violett `#5B4BC4`, Körper Beere `#A31F5A`, Sinne Kupfer `#9C4A10`, Medizinisch & Komplex Petrol `#0B6E75`. Kupfer liegt farblich nah am Fehler-Rot. Die Trennung sichern Icon und Label sowie die Regel, dass Status nie Kategorie-Farben nutzt.
3. **ENTSCHIEDEN (Alex, v1.1):** Die vier Farben werden 1:1 den vier DB-Gruppen zugeordnet: `neurodivergence` Violett, `physical` Beere, `senses` Kupfer, `medical` Petrol. Es gibt keine Kategorien Autismus/AAC/Mobilität/Sensorik und kein neutrales „Weitere Bedarfe“ mehr. Die in v1.0 beschriebene Übergangslösung (Gruppe → „weitere“, nur `autismus_*` → Autismus) und das Mapping in `GROUP_TO_CATEGORY`/`categoriesForCareNeed` sind **ersetzt** durch `groupForCareNeed` in `src/lib/careCategories.ts`. Reine Darstellung, keine DB-Änderung.
   - *Offener Randfall (Annahme von mir):* Drei Enum-Werte stehen in keiner Gruppe von `DIAGNOSIS_CATEGORIES`: `sozial_emotionale_stoerungen` (→ `neurodivergence`), `fehlbildungen_dysmelien` (→ `physical`) und das veraltete `lernbehinderungen` (→ `neurodivergence`). Die Zuordnung folgt den Abschnitten in `src/lib/careNeedLabels.ts` und steht in `UNGROUPED_FALLBACK`.
4. **Icons (v1.2, entschieden von Alex):** lucide `Infinity` (neurodivergence; als `InfinityIcon` importieren, weil `Infinity` ein JS-Global ist), `Accessibility` (physical), `Ear` (senses), `HeartPulse` (medical). Alle vier existieren in der installierten lucide-react 1.8.0 (geprüft am 16.12.2026). Das bisherige Emoji 🧠 der Gruppe Neurodivergenz entfällt ersatzlos.
5. **"Antrag" = Buchungsanfrage.** Im Repo gibt es keinen Sitter-"Antrag". Für Sitter gilt als Moment die erste **bestätigte** Buchungsanfrage. `AntragVerhinderungspflege.tsx` (Abrechnungsthema) bekommt kein Konfetti.
6. **Nur ein Konfetti-Moment:** Das bestehende Konfetti im `WelcomeWizard` wird entfernt.
7. **Primärbutton mit Tinte-Rand 1,5 px**, damit die Buttonform auch ohne den schwachen Gelb-Papier-Kontrast (1,38 : 1) erkennbar ist.
8. **`text-xs` → 14 px, `text-sm` → 15 px global.** Das kann enge Badges und Tabellen umbrechen lassen. Das wird bewusst in Kauf genommen und in PR 7 nachgezogen.
9. **Schatten global auf `none`:** shadcn-Popover-Ebenen bekommen ausdrücklich `shadow-popover` (PR 2). Bis dahin wirken Dropdowns flach, aber mit Rand.
10. **Fokus-Ring hell = Tinte, dunkel = Gelb.** Immer mit 2 px Offset in Hintergrundfarbe.
11. **Breakpoints = Tailwind-Standard.** Der Container wächst max. auf 1360 px (vorher 1400 px).
12. **Fontsource 5.3.1** als Quelle der woff2-Dateien (geprüft am 16.12.2026). Keine Dependency im Repo, daher keine Lockfile-Änderung (Repo hat `package-lock.json` **und** `bun.lock`).
13. **Startseiten-Layout** (Hero, Rechner-Einstieg) ist **nicht** Teil dieser Spec. PR 4 ist nur Grundreinigung. Die Startseiten- und Rechner-Spec folgt separat.
14. Zahlen zum Bestand (Trefferzahlen) stammen aus `rg` auf `main` @ `7f95a8b` und dienen der Orientierung, nicht als Abnahmegrenze.
