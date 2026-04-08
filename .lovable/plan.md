

## Plan: Abrechnungstool im inkludly-Design mit PDF-Automatisierung

### Zusammenfassung
Die bestehende BillingAssistant-Seite (`/abrechnung`) wird komplett im inkludly-Design (wie ElternProfile) neu aufgebaut. Die Kernfunktionen bleiben erhalten, werden aber visuell und funktional erweitert.

### Was bereits existiert
- `BillingAssistant.tsx` mit Budget-Tracking, Booking-Tabelle, PDF-Export (jsPDF + autoTable), E-Mail-Text, Erfolgs-Modal, Abrechnungshistorie
- Route `/abrechnung` ist konfiguriert
- `generateVerhinderungspflegeAntrag.ts` (separater PDF-Generator, aktuell nur von AntragVerhinderungspflege genutzt)
- Billing-Sektion im ElternProfile zeigt nur Budget-Balken

### Aenderungen

**1. `src/pages/BillingAssistant.tsx` — Komplettes Redesign**

Design-Umstellung auf inkludly-Sprache:
- Alle `Card`-Komponenten ersetzen durch custom Sections mit `rounded-[2.5rem] border-[3px] border-slate-800/50`
- Inputs: `bg-slate-50 border-2 rounded-xl font-bold`
- Headlines: `font-black text-slate-800`
- Buttons: `rounded-2xl font-black`
- Alle Uebergaenge mit `framer-motion` / `AnimatePresence`

Funktionale Erweiterungen:
- **Booking-Status-Anzeige**: Jeder Einsatz zeigt Status-Badge (ausstehend = amber, bestaetigt = emerald). Eltern koennen per Klick bestaetigen
- **PDF-Text**: Ersetze den aktuellen Leistungsnachweis-Text durch den exakten Textbaustein aus der Anforderung (Antrag auf Erstattung gemaess § 39 SGB XI mit allen Platzhaltern)
- **Bestaetigungs-Modal**: Vor PDF-Versand zeige Zusammenfassungs-Modal im App-Design mit allen Daten
- **Erfolgs-Animation**: Bestehendes Confetti + Modal beibehalten, Text anpassen auf "Antrag wurde erfolgreich uebermittelt"
- **Validierung**: Pruefe ob Versichertennummer und Kindname vorhanden, zeige dezenten Hinweis wenn nicht

**2. `src/pages/ElternProfile.tsx` — Billing-Sektion erweitern**

- Unter dem Budget-Balken einen CTA-Button "Abrechnung erstellen" hinzufuegen, der zu `/abrechnung` navigiert
- Zeige Anzahl abrechenbarer Termine als Teaser-Text
- Zeige letzte Abrechnung (Datum) falls vorhanden

### Technische Details

- PDF-Generierung: Bestehende `jsPDF`-Logik wird aktualisiert mit dem neuen Textbaustein. Alle Platzhalter (`parentName`, `childName`, `childBirthday`, `insuranceNumber`, `sitterName`, `date`, `duration`, `hourlyRate`, `totalAmount`) werden aus den bestehenden Datenquellen befuellt
- Kein neues DB-Schema noetig — `bookings`, `children`, `billing_history` haben bereits alle benoetigten Felder
- `children.birth_year` wird fuer `childBirthday` genutzt (nur Jahrgang vorhanden, kein exaktes Datum)
- E-Mail-Versand: Bestehende `mailto:`-Logik mit dem neuen Antragstext

### Dateien
- `src/pages/BillingAssistant.tsx` — Komplettes Redesign + neuer PDF-Text + Bestaetigungs-Modal + Validierung
- `src/pages/ElternProfile.tsx` — Billing-Sektion mit Navigation-Button erweitern

### Keine DB-Aenderungen noetig

