
# Prio 2: Design System & UI-Vereinheitlichung

## Ist-Zustand (gemessen)
- **643** hardcoded `text-{farbe}-{nr}` Klassen in `src/`
- **328** hardcoded `bg-{farbe}-{nr}` Klassen → insgesamt **~971** Stellen ohne Token
- **AppShell** existiert, aber nur 2 Pages nutzen es — **ParentLayout** ist parallel im Einsatz
- **Booking-Status**: 7 Werte (`pending | confirmed | rejected | completed | cancelled | no_show | active`) — Logik dupliziert in `BookingManager.tsx` & `MyBookingsList.tsx`
- Tokens für Trust/Sage/Warm vorhanden, aber **keine semantischen Status-Tokens** (success/warning/info/danger)

## Schritt 1 — Design-Tokens erweitern

**Datei:** `src/index.css` + `tailwind.config.ts`

Neue HSL-Variablen für Status & Surfaces:
```text
--success / --success-foreground / --success-muted
--warning / --warning-foreground / --warning-muted
--info    / --info-foreground    / --info-muted
--danger  → mappt auf bestehendes --destructive
--surface-raised   (für hervorgehobene Cards)
--surface-sunken   (für Hintergrund-Sektionen)
```
Semantik (Light):
- success = Salbeigrün (152 50% 42%)
- warning = Bernstein (35 85% 52%)
- info    = Trust-Blau (211 42% 50%)
- danger  = bestehend

Dark-Mode-Pendants ergänzen.
Tailwind-Config: `success`, `warning`, `info` als Farbgruppen registrieren.

## Schritt 2 — Wiederverwendbare Layout-Komponenten

Neu in `src/components/layout/`:

1. **`PageHeader.tsx`** — Titel + Untertitel + optionale Aktionen + Breadcrumbs. Ersetzt ~14 unterschiedliche Header-Implementierungen.
2. **`SectionCard.tsx`** — Card mit Icon + Titel + Description + Slot. Ersetzt ~30 Card+CardHeader+CardTitle-Wiederholungen.
3. **`StatusBadge.tsx`** — Mapped Booking-/Billing-Status auf einheitliche Farben + Icons + DE-Label.
4. **`EmptyState.tsx`** — Icon + Titel + Beschreibung + CTA. Ersetzt ~12 Ad-hoc-Empty-States.
5. **`ScreenContainer.tsx`** — Standard-Padding + max-width für alle Pages.

## Schritt 3 — Status-Logik zentralisieren

Neu: `src/lib/bookingStatus.ts`
```text
- BookingStatus type (single source of truth)
- statusMeta: { label, color, icon, description } pro Status
- getNextActions(status, role) → erlaubte Übergänge
```
`BookingManager.tsx` + `MyBookingsList.tsx` + `Buchungen.tsx` + `Dashboard.tsx` nutzen das.

## Schritt 4 — Layout-Konsolidierung

- **Alle Pages** auf `AppShell` umstellen (aktuell 2/14)
- `ParentLayout.tsx` löschen, Bottom-Nav in `AppShell` integrieren mit rollenbasierten Tabs (Eltern vs. Sitter vs. Admin)
- `ScreenContainer` als innerer Wrapper

## Schritt 5 — Hardcoded-Farben Cleanup (~971 Stellen)

Migrations-Map (mechanisch via find/replace pro Datei):
```text
text-green-600/700  → text-success
bg-green-50/100     → bg-success-muted
text-red-500/600    → text-destructive
bg-red-50/100       → bg-destructive/10
text-amber|yellow-* → text-warning
bg-amber|yellow-50  → bg-warning-muted
text-blue-600/700   → text-info  (oder text-primary)
text-gray|slate-*   → text-muted-foreground / text-foreground
bg-gray|slate-50    → bg-muted
```
Reihenfolge nach Page-Größe (BillingAssistant, SitterProfile, Admin, Nachrichten zuerst — größter Hebel).

## Schritt 6 — Radius-Standardisierung

Drei erlaubte Stufen: `rounded-md` (Inputs/Badges), `rounded-lg` (Cards), `rounded-2xl` (Hero/Modals).
Alle anderen (`rounded-xl`, `rounded-3xl`, `rounded-full` außer Avatars/Pills) ersetzen.

---

## Reihenfolge & Aufwand

| Schritt | Was | Risiko |
|---|---|---|
| 1 | Tokens (CSS + Tailwind) | sehr niedrig |
| 2 | 5 Layout-Komponenten | niedrig |
| 3 | bookingStatus.ts + Refactor 4 Files | mittel (Logik) |
| 4 | AppShell auf alle Pages | mittel (visueller Diff) |
| 5 | Farben-Cleanup (mehrere Runden) | niedrig pro Datei |
| 6 | Radius-Cleanup | sehr niedrig |

## Was NICHT in diesem Plan ist
- Refactoring der Mega-Files in kleinere Module → Prio 5
- Inhaltliche Änderungen an Flows
- Email-Templates (Prio 1)

## Vorschlag
Ich starte mit **Schritt 1 + 2** in einer Runde (Tokens + alle 5 Komponenten). Danach Schritt 3 (Status-Zentralisierung) — das gibt sofort sichtbare Vereinheitlichung. Schritt 4–6 in Folge-Runden, weil Cleanup-lastig.
