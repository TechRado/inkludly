

# Block-basiertes Buchungssystem für SitterDetail

## Übersicht
Ersetze den Chat-Umweg durch ein direktes Buchungssystem: Klick auf verfügbare TimeSlot-Blöcke öffnet einen Terminanfrage-Dialog mit Start/Ende-Picker. Der "Jetzt anfragen"-Button scrollt zum Verfügbarkeitsbereich.

## Änderungen

### 1. TimeSlotGrid erweitern (`src/components/TimeSlotGrid.tsx`)
- Neues optionales Prop: `onSlotClick?: (day: number, slot: TimeSlotType) => void`
- Wenn `readOnly` UND `onSlotClick` gesetzt: grüne Blöcke werden klickbar (`cursor-pointer`, Hover-Effekt)
- Klick auf einen ausgewählten (grünen) Block ruft `onSlotClick(day, slot)` auf

### 2. Neuer Buchungsdialog (`src/components/SlotBookingDialog.tsx`)
- Empfängt: `day_of_week`, `time_slot`, `sitterProfileId`, `sitterName`, `sitterUserId`, `open`, `onOpenChange`
- Zeigt: Tag + Zeitblock-Label (z.B. "Montag, Abends (18–23 Uhr)")
- Zwei `<input type="time">` für Start/Ende, validiert gegen den Block:
  - vormittags: 08:00–12:00
  - nachmittags: 12:00–18:00
  - abends: 18:00–23:00
- Textarea für optionale Nachricht (max 500 Zeichen)
- Button "Verbindliche Anfrage senden"
- Bei Absenden:
  - Insert in `bookings` (parent_id, sitter_profile_id, day_of_week, start_time, end_time, message, status: 'pending')
  - Automatischer Chat-Eintrag: Conversation finden/erstellen → Message mit "📅 Terminanfrage: Mo, 18:00–21:00 Uhr"
  - Toast: "Anfrage gesendet!"

### 3. SitterDetail anpassen (`src/pages/SitterDetail.tsx`)
- **"Jetzt anfragen" Button** (Zeile 278-285): Statt `handleContact` → smooth-scroll zu `#verfuegbarkeit` mit einem Hinweis-Toast: "Wähle einen freien Slot im Kalender aus, um [Name] anzufragen."
- **Verfügbarkeits-Sektion** (Zeile 387): `id="verfuegbarkeit"` hinzufügen
- **TimeSlotGrid**: `onSlotClick` Prop setzen → öffnet den neuen `SlotBookingDialog`
- State für Dialog: `bookingSlot`, `bookingDialogOpen`
- `handleContact` Funktion kann vereinfacht/entfernt werden

### 4. BookingRequest.tsx
- Wird nicht mehr in SitterDetail verwendet (war es auch vorher nicht direkt). Kann bestehen bleiben für andere Nutzung.

## Dateien

| Datei | Änderung |
|---|---|
| `src/components/TimeSlotGrid.tsx` | `onSlotClick` Prop, klickbare grüne Blöcke |
| `src/components/SlotBookingDialog.tsx` | Neuer Dialog mit Time-Picker + Validierung + DB-Insert |
| `src/pages/SitterDetail.tsx` | Button → Scroll, Dialog-Integration, `id="verfuegbarkeit"` |

