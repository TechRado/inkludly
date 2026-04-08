

## Plan: Smart Sharing — Web Share API + Desktop Fallback

### Übersicht
Der "Senden"-Button in der E-Mail-Sektion wird durch eine intelligente Versand-Logik ersetzt, die auf mobilen Geräten das native Share-Sheet (mit PDF als Datei) öffnet und auf Desktop automatisch die PDF herunterlädt + den Mail-Client öffnet.

### Änderungen in `src/pages/BillingAssistant.tsx`

**1. PDF als Blob erzeugen statt direkt speichern**
- Die `generatePDF`-Funktion wird so umgebaut, dass sie den `jsPDF`-Output als `Blob` zurückgibt (via `doc.output("blob")`) und zusätzlich im State speichert, statt direkt `doc.save()` aufzurufen.
- Neuer State: `generatedPdfBlob` und `generatedPdfFilename`.

**2. Senden-Button Logik ersetzen (Zeilen ~782-795)**

Beim Klick auf "Senden":
- **Mobile (Web Share API verfügbar)**: `navigator.share({ files: [pdfFile], title, text })` — öffnet natives Share-Sheet mit PDF als Anhang.
- **Desktop (Fallback)**: 
  1. PDF als Download auslösen (`URL.createObjectURL` + unsichtbarer `<a>` Link)
  2. `window.location.href = mailto:...` mit vorkonfiguriertem Betreff und Body

**3. Mail-Konfiguration**
- Betreff: `Antrag auf Verhinderungspflege - [Kindname] - [Versichertennummer]`
- Body: `Sehr geehrte Damen und Herren, anbei erhalten Sie meinen Antrag auf Erstattung der Verhinderungspflege für mein Kind [Kindname]. Das Dokument befindet sich im Anhang.`

**4. Success-Modal anpassen**
- Nach erfolgreichem Teilen/Download: bestehende Erfolgs-Animation zeigen mit angepasstem Text ("Antrag wurde erfolgreich übermittelt")

### Technische Details
- `navigator.canShare({ files })` prüft, ob File-Sharing unterstützt wird
- PDF-Blob wird als `new File([blob], filename, { type: 'application/pdf' })` verpackt
- Die bestehende `doc.save()` in `generatePDF` wird durch `doc.output("blob")` ersetzt; Download erfolgt separat
- Kein neues Package nötig — Web Share API ist browser-nativ

### Dateien
- `src/pages/BillingAssistant.tsx` — generatePDF umbau, Senden-Button Logik, Mail-Text

### Keine DB-Änderungen nötig

