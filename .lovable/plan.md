

# Unterschrift & Archiv in "Einnahmen & Abrechnung" verschieben

## Änderung

Die Sektionen **Digitale Unterschrift** (Zeilen 785–828) und **Einsatz-Archiv** (Zeilen 830–844) aus dem Sitter-Profil entfernen und stattdessen in die Seite **Einnahmen & Abrechnung** (`src/pages/BillingAssistant.tsx`) integrieren.

### SitterProfile.tsx
- Zeilen 785–844 (Unterschrift + Archiv Collapsibles) entfernen
- "Einnahmen & Abrechnung"-Button bleibt bestehen

### BillingAssistant.tsx
- Zwei neue Collapsible-Sektionen am Ende hinzufügen:
  1. **Digitale Unterschrift** — gleicher Code wie bisher (SignaturePad, gespeicherte Unterschrift anzeigen/ändern)
  2. **Einsatz-Archiv** — `<CompletedBookingsList role="sitter" />` einbetten
- Imports ergänzen: `SignaturePad`, `CompletedBookingsList`, `Pen`, `ClipboardList`, `Collapsible`-Komponenten

### Dateien
- `src/pages/SitterProfile.tsx` — Sektionen entfernen
- `src/pages/BillingAssistant.tsx` — Sektionen einfügen

