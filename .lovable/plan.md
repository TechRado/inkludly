# Prio 4 — Kern-Flows vereinheitlichen

Vier zusammenhängende Schritte. Reihenfolge so gewählt, dass spätere Schritte auf früheren aufbauen. Pro Schritt erfolgt User-Bestätigung vor dem nächsten.

---

## 4.1 Universelle `<BookingCard>`

**Ziel:** Eine wiederverwendbare Card statt drei separater Karten-Renderings in `MyBookingsList`, `BookingManager`, `CompletedBookingsList`, `SitterDashboardView`.

**Neue Datei:** `src/components/booking/BookingCard.tsx`

Props:
- `booking` (Buchungsdaten: id, status, scheduled_start/end, total_price, child_name, counterpart_name, counterpart_avatar)
- `viewerRole`: `"parent" | "sitter"` — bestimmt welche Counterpart-Info gezeigt wird
- `actions?`: optional Action-Slot (Buttons, Menü) — Kompatibilität mit 4.3
- `onClick?`: Card-weiter Click (Detail öffnen)
- `density?`: `"compact" | "default"` — kompakt für Dashboard-Listen, default für Buchungs-Seite
- `highlight?`: boolean — z. B. bei `pending` Anfragen für Sitter

Innerer Aufbau:
- Header: Avatar + Name (Counterpart) + `StatusBadge` rechts
- Meta: Datum/Zeit (formatiert via `date-fns` `de` locale), Dauer, Preis
- Optional: Kind-Name + Specs-Snippet (nur bei `density="default"`)
- Footer-Slot für `actions`

Verwendet Tokens (`bg-card`, `border-border`, `text-muted-foreground`) — keine rose/amber-Klassen, da rein funktional.

**Refactor:**
- `MyBookingsList`: ersetzt inline-Karten durch `<BookingCard viewerRole="parent" />`
- `BookingManager`: nutzt `<BookingCard viewerRole="sitter" highlight={status==="pending"} />`
- `CompletedBookingsList`: `<BookingCard density="compact" />`
- `SitterDashboardView`: gleiches Pattern, Action-Slot leer

---

## 4.2 Status-Logik in `lib/bookingStatus.ts` erweitern

`bookingStatus.ts` existiert bereits (130 LOC, BOOKING_STATUS_META + getNextActions + STATUS_GROUPS). Ergänzungen:

- `canTransition(from, to, role)`: explizite State-Machine-Validierung
- `getStatusTabs(role)`: rollenspezifische Tab-Konfiguration für Listen-Pages (Eltern: Anfragen / Bevorstehend / Vergangen — Sitter: Neu / Bestätigt / Abgeschlossen)
- `formatBookingTimeRange(start, end)`: zentralisierte Datum/Zeit-Formatierung (wird aktuell 4× dupliziert)
- `getCounterpartLabel(role)`: "Fachkraft" vs. "Familie"

Alle bestehenden Konsumenten von ad-hoc Status-Strings (BookingManager, Buchungen, Dashboard) auf diese Helpers migrieren.

---

## 4.3 `<ActionSheet>` — Modal-Standard

**Neue Datei:** `src/components/layout/ActionSheet.tsx`

Responsive Wrapper:
- `< md` (mobile): rendert `Drawer` aus `@/components/ui/drawer` (bottom-sheet)
- `≥ md` (desktop): rendert `Dialog` aus `@/components/ui/dialog`

API:
```ts
<ActionSheet open={x} onOpenChange={…} title="…" description="…">
  {children}
  <ActionSheet.Footer>{actions}</ActionSheet.Footer>
</ActionSheet>
```

Detection via `useIsMobile()` Hook (existiert bereits in `src/hooks/use-mobile.tsx`).

**Migration (sukzessiv, nicht alles in einem Aufwasch):**
- Pilot: `FeedbackDialog`, `SubmitConfirmationModal`, `SlotBookingDialog`
- Größere Modals (`CreateBillingDialog`, `ManualTrackingDialog`, `HealthDataConsentDialog`) in einem Folge-Schritt — deren Inhalt ist komplex, separate PR-artig
- Branding-Optik (rose/amber in FeedbackDialog) bleibt erhalten (Memory-Regel)

---

## 4.4 Badge-Größen vereinheitlichen

**Problem:** `TrustBadge` und `VerifiedBadge` haben aktuell hardcodierte Größen pro Verwendungsort.

**Lösung:** `size` Prop mit drei Stufen:

| size | Verwendung | Höhe | Icon | Text |
|------|-----------|------|------|------|
| `sm` | SitterCard in Listen, BookingCard | 20px | 12px | text-[10px] |
| `md` | SitterDetail Header, ProfileHeader | 28px | 16px | text-xs |
| `lg` | SitterProfile (eigener Profil-Banner) | 36px | 20px | text-sm |

Anwendung: `<TrustBadge data={…} size="md" />`, `<VerifiedBadge type="…" size="sm" />`.

Alle Call-Sites in `SitterProfile.tsx`, `SitterDetail.tsx`, `SitterCard.tsx` auf neue Prop umstellen, hardcodierte `w-*`/`h-*`/`text-*` entfernen.

---

## Reihenfolge & Lieferung

1. **4.2 zuerst** (Helpers ergänzen) — kleine Änderung, blockiert nichts, wird in 4.1 verwendet
2. **4.4** (Badge-sizes) — isoliert, schnell
3. **4.1 BookingCard** + Migration aller 4 Listen
4. **4.3 ActionSheet** + Pilot-Migration (3 Modals)

Nach jedem Schritt kurzer Stopp zur visuellen Abnahme im Preview.

---

## Memory-Updates

- `mem://design/layout-components`: Eintrag für `BookingCard` und `ActionSheet`
- `mem://index.md` Core-Regel: "Listen-Karten für Buchungen IMMER `BookingCard`. Modals via `ActionSheet` (responsive)."
- `mem://design/tokens` (oder neu): Badge-Size-Skala dokumentieren
