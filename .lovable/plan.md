## Design-System Cleanup — 8 Punkte

Reine Such-Ersetzen-Aktionen über die bestehenden Dateien. Keine neuen Features, keine Logik-/Routing-/DB-Änderungen.

### 1. App.css entfernen
- `src/App.css` löschen (enthält nur `#root { max-width; margin; padding; text-align: center }` + ungenutzte `.logo`/`.card`/`.read-the-docs` Styles, die mit dem Tailwind-Layout kollidieren).
- Prüfen, ob `App.css` irgendwo importiert wird (`main.tsx`/`App.tsx`); Import entfernen, falls vorhanden.
- `src/index.css` bleibt unverändert — dort liegen die Design-Tokens.

### 2. `font-black` → `font-bold`
- Globale Suche `font-black` (~50 Treffer in ~40 Dateien).
- Alle ersetzen durch `font-bold`, **Ausnahme**: große Hero-Stat-Zahlen auf `src/pages/Index.tsx` (z. B. „500+", „4.9★"). Aktueller `Index.tsx` hat keine solchen Stat-Blöcke — daher in der Praxis alle Treffer ersetzt. Falls beim Durchgang ein Statistik-Block sichtbar wird, dort `font-black` belassen.

### 3. Border-Radius-Tokens
- In `tailwind.config.ts` → `extend.borderRadius`:
  ```ts
  card: '1.25rem',
  pill: '2rem',
  chip: '0.75rem',
  ```
  (bestehende `card: '2.5rem'` und `item: '2rem'` durch obige Werte ersetzen bzw. ergänzen — `card` wird überschrieben auf 1.25rem laut Vorgabe; `item` bleibt für Rückwärtskompatibilität, wird aber nicht mehr empfohlen).
- Suchen & ersetzen über `src/`:
  - `rounded-[1rem]`, `rounded-[1.25rem]`, `rounded-[1.5rem]` → `rounded-card`
  - `rounded-[2rem]`, `rounded-[2.5rem]` → `rounded-pill`
  - `rounded-[0.5rem]`, `rounded-[0.625rem]`, `rounded-[0.75rem]` → `rounded-chip`

### 4. Landing-CTA an App-CTA angleichen
- Primärer Button-Variant ist `default` in `src/components/ui/button.tsx` (`bg-primary text-primary-foreground hover:bg-primary/90`).
- In `src/pages/Index.tsx` die beiden Hauptbuttons („Betreuung finden", „Jetzt starten") und den CTA in der CTA-Section: aktuell `bg-gradient-to-r from-rose-500 to-amber-500 …` → ersetzen durch Standard-Variant (kein `className`-Override für Farbe; Form-Klassen wie `rounded-2xl h-14 w-full` bleiben).

### 5. 44px Touch-Targets
- Im `src/`-Tree alle `<button>`/`<a>` und `[role=button]`/`onClick`-Handler-Elemente prüfen, die nicht über shadcn `Button` (hat bereits `h-10`/`h-11`) laufen.
- Wo `min-h-11 min-w-11` fehlt → ergänzen. Icon-only ohne Padding → `p-2` ergänzen.
- Schwerpunkt: `NotificationBell`, `LanguagePicker`, `NavLink`, kleine Icon-Buttons in Listen (`PendingTrackingsList`, `SitterCard` usw.). Layout/Aussehen sonst unverändert.

### 6. Niedrig-kontrastiger Body-Text
- `text-slate-300` → `text-slate-600`
- `text-slate-400` → `text-slate-500`
- Pro Treffer kurz prüfen: liegt das Element auf dunklem Hintergrund (`bg-slate-800`/`bg-slate-900`/dunkler Card)? → unverändert lassen. Sonst ersetzen.

### 7. Mini-Schriftgrößen
- `text-[10px]`, `text-[11px]`, `text-[9px]` → `text-xs` (alle Vorkommen).

### 8. Header-Animation einmal pro Session
- Landing-Header sitzt in `src/components/AppShell.tsx` (Top-Bar) bzw. der Top-Banner-Motion in `src/pages/Index.tsx`.
- Identifizieren, welches `motion.*`-Element die Mount-Animation für die Header/Navbar fährt; dort:
  ```tsx
  const hasAnimated = sessionStorage.getItem('headerAnimated');
  …
  initial={hasAnimated ? false : { opacity: 0, y: -20 }}
  animate={{ opacity: 1, y: 0 }}
  onAnimationComplete={() => sessionStorage.setItem('headerAnimated', 'true')}
  ```
- Hero-Inhalt in `Index.tsx` (`fadeUp` Sektionen) wird **nicht** angefasst — nur Header/Navbar.

### Verifikation
- Nach allen Änderungen: keine TS-Errors (Build läuft automatisch über die Harness).
- Stichproben-Greps: keine `font-black` außer in markierten Hero-Zahlen, keine `rounded-[…rem]` mehr, keine `text-[10px|11px|9px]` mehr.

### Nicht im Scope
- Neue Komponenten, Refactors, Logik-/Routing-/DB-Änderungen.
- Dark-Mode-Token-Anpassungen über die genannten Klassen hinaus.
