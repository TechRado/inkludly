

## Plan: Abrechnungs-Assistent v2 — Filter-Bar, Checkbox-Selektion & Leistungsnachweis-PDF

### Uebersicht
Der bestehende Abrechnungsassistent wird um eine Filter-Bar (Zeit + Sitter), ein ueberarbeitetes Checkbox-System fuer Privatzahlungs-Ausschluss, und ein komplett neues PDF-Layout ("Leistungsnachweis") erweitert.

### Aenderungen in `src/pages/BillingAssistant.tsx`

**1. Filter-Bar ueber der Einsatz-Liste (Zeilen ~687-690)**

Zwei pillenfoermige Filter-Elemente im Chip-Design einfuegen:
- **Zeitfilter**: Chips "Diesen Monat", "Letzter Monat", "Dieses Jahr", "Individuell" (bei Individuell: Date-Range-Popover mit zwei Calendar-Komponenten)
- **Sitter-Filter**: Chip-Leiste mit allen einzigartigen Sitter-Namen aus den Bookings, plus "Alle"
- State: `timeFilter` (string), `customDateRange` (start/end), `sitterFilter` (string | null)
- Die Booking-Liste wird per `useMemo` nach diesen Filtern gefiltert (`filteredBookings`)
- Design: `rounded-full bg-slate-100 px-4 py-2 text-xs font-black` aktiv: `bg-slate-800 text-white`

**2. Checkbox-System ueberarbeiten (Zeilen ~691-750)**

- Jeder Einsatz erhaelt eine Checkbox (gruenes Haekchen-Design, bereits vorhanden als Toggle-Button)
- Aenderung: Bestaetigte Einsaetze sind standardmaessig NICHT ausgewaehlt — Eltern muessen bewusst anwaehlen
- Neuer Hinweistext ueber der Liste: "Waehle die Einsaetze aus, die du bei der Krankenkasse einreichen moechtest. Privat bezahlte Einsaetze kannst du weglassen."
- "Alle auswaehlen / Alle abwaehlen" Toggle-Button oberhalb der Liste

**3. PDF komplett neu: "Leistungsnachweis" (generatePDF-Funktion, Zeilen ~381-520)**

Neuer Aufbau basierend auf der Vorlage:

a) **Titel**: "Leistungsnachweis ueber erbrachte stundenweise Ersatzpflege gemaess § 39 SGB XI"

b) **Stammdaten-Block** (tabellarisch):
   - Sorgeberechtigte/r: parentName
   - Name des Kindes: childName
   - Versichertennummer: insuranceNumber
   - Pflegegrad: careLevel
   - Verhaeltnis zum Sitter: "Nicht verwandt / nicht verschwaegert"
   - Zeitraum: periodText

c) **Leistungstabelle** (jspdf-autotable):
   - Spalten: Datum | Tag | Zeitraum (von-bis) | Stunden | Sitter-Name (Fachkraft) | Satz/Std. | Summe
   - Tag-Spalte: Wochentag aus `DAYS[b.day_of_week]`

d) **Rechtliche Texte**:
   - "Die Ersatzpflege wurde stundenweise (unter 8 Std./Tag) erbracht. Es besteht kein Beschaeftigungsverhaeltnis zwischen Sitter und Plattform."
   - "Die aufgefuehrten Leistungen wurden tatsaechlich erbracht und die Angaben sind vollstaendig und richtig."

e) **Unterschriften-Felder** (zwei Boxen nebeneinander):
   - Links: "Datum, Unterschrift Sitter"
   - Rechts: "Datum, Unterschrift Sorgeberechtigte"

**4. Download-Button umbenennen**

- Text: "Leistungsnachweis herunterladen"
- Farbe: `bg-emerald-600` statt `bg-slate-700`

**5. Versand-Logik bleibt wie implementiert** (Web Share API + mailto Fallback)

### Technische Details

- Filter nutzen bestehende Shadcn Calendar + Popover Komponenten
- `filteredBookings = useMemo(() => bookings.filter(zeitFilter).filter(sitterFilter), [...])`
- PDF-Titel aendert sich von "Antrag auf Erstattung..." zu "Leistungsnachweis ueber erbrachte stundenweise Ersatzpflege..."
- Stammdaten als `autoTable` mit 2 Spalten (Label | Wert), kein Header, dezentes Styling
- Leistungstabelle mit 7 Spalten wie beschrieben
- Gesamtsumme dynamisch aus angehakten Elementen (bereits implementiert via `selectedTotal`)

### Dateien
- `src/pages/BillingAssistant.tsx` — Filter-Bar, Checkbox-UX, PDF-Neuaufbau, Button-Umbenennung

### Keine DB-Aenderungen noetig

