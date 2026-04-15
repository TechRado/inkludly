

# Sitter Dashboard Command Center Redesign

## Übersicht
Komplettes visuelles und funktionales Redesign des `SitterDashboardView.tsx` mit neuem Grid-Layout, Glassmorphism Pioneer-Card, Finanzen-Kachel, Quick-Links und konsistentem Design-System.

## Änderungen in `src/components/SitterDashboardView.tsx`

### 1. Style-Sync: Globale Design-Anpassungen
- Alle Kacheln: `rounded-[2rem]` bis `rounded-[2.5rem]`, `border-slate-100`, `shadow-sm`
- Icons in farbigen Pastell-Bubbles (z.B. `bg-rose-50`, `bg-emerald-50`, `bg-blue-50`)

### 2. Pioneer/Feedback-Card Redesign
- Glassmorphism-Effekt: `bg-gradient-to-br from-amber-50/50 to-rose-50/50 backdrop-blur-sm`
- `Sparkles`-Icon beibehalten, Text kompakter
- X-Button + localStorage-Sync bleibt
- "Feedback geben" wird dezenter Outline-Button (`variant="outline"`) statt gefülltem grünem Button

### 3. Layout-Struktur (Neues Grid)

```text
┌──────────────────────────────────────┐
│  Nächster Einsatz (Full Width)       │
│  Gradient-Card + "Einsatz starten"   │
└──────────────────────────────────────┘
┌─────────────────┐ ┌─────────────────┐
│  💶 Finanzen     │ │  📬 Offene      │
│  Verdient diesen │ │  Anfragen (3)   │
│  Monat: XX €     │ │  Bubble-Count   │
└─────────────────┘ └─────────────────┘
┌──────────────────────────────────────┐
│  Offene Anfragen Detail-Liste        │
│  (Bestätigen/Ablehnen mit Animation) │
└──────────────────────────────────────┘
┌──────────────────────────────────────┐
│  Management: Einsatz-Nacherfassungen │
└──────────────────────────────────────┘
┌──────────────────────────────────────┐
│  Quick-Links                         │
│  [Verfügbarkeit] [Abrechnung]        │
└──────────────────────────────────────┘
┌──────────────────────────────────────┐
│  Profilkarte (hochwertig)            │
└──────────────────────────────────────┘
```

### 4. Neue Finanzen-Kachel
- Query: Summe der bestätigten Bookings des aktuellen Monats (aus `bookings` mit `status = 'confirmed'`)
- Euro-Icon in `bg-rose-50` Bubble
- Anzeige: "Verdient diesen Monat" + formatierter Betrag

### 5. Offene Anfragen als separate Kachel + Detail
- Kleine Summary-Kachel mit Bubble-Count (2-Spaltig neben Finanzen)
- Detail-Liste darunter (bestehende Logik mit Bestätigen/Ablehnen + `AnimatePresence`)

### 6. Quick-Links Sektion
- "Verfügbarkeit anpassen" → Link `/sitter/profil`
- "Abrechnungs-Assistent" → Link `/abrechnung`
- Gestylt als abgerundete Outline-Buttons mit Icons

### 7. Profil-Navigation ersetzen
- Statt einfachem Text-Link: Hochwertige Card mit Avatar-Platzhalter, Name und Pfeil
- Link zu `/sitter/profil`

### 8. AnimatePresence für Anfragen
- Bereits teilweise vorhanden, wird auf alle Anfrage-Interaktionen erweitert (exit-Animationen beim Bestätigen/Ablehnen)

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/components/SitterDashboardView.tsx` | Komplettes Redesign: Layout, Styling, Finanzen-Kachel, Quick-Links, Profil-Card |

Keine DB-Migration nötig. Bestehende Logik (fetchBookings, handleResponse, Notifications) bleibt erhalten.

