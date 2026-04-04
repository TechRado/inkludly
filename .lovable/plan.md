
# PDF-Export: Verhinderungspflege-Antrag (§39 SGB XI)

## Übersicht
Neue Seite `/antrag-verhinderungspflege` mit Formular für den Verhinderungspflege-Antrag. Generiert ein professionelles PDF im Pflegekassen-Format. Nur für eingeloggte Eltern zugänglich.

## Technische Umsetzung

### 1. Abhängigkeit
- `jspdf` für client-seitige PDF-Generierung (kein Backend nötig)

### 2. Neue Seite: `src/pages/AntragVerhinderungspflege.tsx`
**Formularfelder:**
- Name des Pflegebedürftigen (Vor- + Nachname)
- Geburtsdatum des Pflegebedürftigen
- Anschrift (Straße, PLZ, Ort)
- Pflegegrad (Dropdown: 2–5)
- Pflegekasse (Name)
- Versichertennummer
- Zeitraum der Verhinderungspflege (Von–Bis Datepicker)
- Grund der Verhinderung (z.B. Urlaub, Krankheit)
- Name der Ersatzpflegeperson
- Anschrift der Ersatzpflegeperson
- Verwandtschaftsgrad (falls vorhanden)
- Kosten pro Tag / Gesamtkosten
- Unterschriftsdatum

**Verhalten:**
- Auth-Check: Nur eingeloggte Eltern sehen die Seite
- Vorausfüllung: Name aus Profil, Kinder-Daten wenn vorhanden
- Validierung aller Pflichtfelder vor PDF-Generierung
- Download-Button generiert PDF und triggert Browser-Download

### 3. PDF-Generierung: `src/lib/generateVerhinderungspflegeAntrag.ts`
- Professionelles Layout im Behörden-Stil
- Kopfbereich mit "Antrag auf Leistungen der Verhinderungspflege nach §39 SGB XI"
- Strukturierte Abschnitte mit Linien und Labels
- Platzhalter für Unterschrift
- A4-Format

### 4. Routing & Navigation
- Route `/antrag-verhinderungspflege` in App.tsx
- Link im Eltern-Profil (Button "Antrag erstellen")
- Link in der Navbar (nur für Eltern sichtbar, unter "Mein Profil" oder als eigener Punkt)

### 5. Dateien
- `src/pages/AntragVerhinderungspflege.tsx` — Formular + Download
- `src/lib/generateVerhinderungspflegeAntrag.ts` — PDF-Logik
- Änderungen: `src/App.tsx`, `src/components/Navbar.tsx`, `src/pages/ElternProfile.tsx`
