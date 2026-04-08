

## Plan: Signaturen, Download-Button & PDF-Anhang-Hinweis

### Problem
1. Der PDF fehlt die **Unterschrift der Eltern und des Betreuers** (Signaturlinien)
2. Es gibt keinen separaten **Download-Button** — Eltern muessen das PDF auch eigenstaendig herunterladen koennen
3. Der `mailto:`-Link kann technisch keine Dateianhänge senden — das muss klar kommuniziert werden

### Aenderungen in `src/pages/BillingAssistant.tsx`

**1. PDF-Signaturen (generatePDF-Funktion, nach dem Schlusstext)**

Zwei Unterschriftsfelder am Ende des PDFs hinzufuegen:
- Linke Seite: Unterschriftslinie + "Unterschrift Erziehungsberechtigte/r" + parentName darunter
- Rechte Seite: Unterschriftslinie + "Unterschrift Betreuungsperson" + sitterName darunter
- Darunter: "Ort, Datum: _______________"

**2. Separater Download-Button**

In der E-Mail-Sektion (Zeilen ~779-841) einen dritten Button hinzufuegen:
- **"PDF herunterladen"** (Download-Icon, slate-Farbe) — laedt die generierte PDF direkt herunter via `URL.createObjectURL`
- Platzierung: ueber oder neben "Kopieren" und "Senden"
- Disabled wenn kein PDF generiert

**3. Senden-Button Hinweis anpassen**

Da `mailto:` keine Dateianhänge unterstuetzt und die Web Share API nur auf Mobilgeraeten funktioniert:
- Unter dem Senden-Button einen kleinen Hinweis anzeigen: "Tipp: Das PDF wird automatisch heruntergeladen. Bitte fuege es manuell als Anhang in der E-Mail hinzu."
- Auf Mobile (Web Share API): Hinweis entfaellt, da die PDF als Datei geteilt wird

### Technische Details

PDF-Signaturen (jsPDF):
```
// Nach schlussLines
cy += schlussLines.length * 4.5 + 20;
doc.setLineWidth(0.3);
doc.line(ml, cy, ml + 70, cy);          // linke Linie
doc.line(ml + 90, cy, ml + 90 + 70, cy); // rechte Linie
doc.setFontSize(8);
doc.text("Unterschrift Erziehungsberechtigte/r", ml, cy + 5);
doc.text("Unterschrift Betreuungsperson", ml + 90, cy + 5);
doc.text(parentName, ml, cy + 10);
doc.text(sitterNames, ml + 90, cy + 10);
```

Download-Button:
```tsx
<button onClick={() => {
  const url = URL.createObjectURL(generatedPdfBlob);
  const a = document.createElement("a");
  a.href = url; a.download = generatedPdfFilename;
  a.click(); URL.revokeObjectURL(url);
}} disabled={!generatedPdfBlob}>
  <Download /> PDF herunterladen
</button>
```

### Dateien
- `src/pages/BillingAssistant.tsx` — PDF-Signaturen, Download-Button, Anhang-Hinweis

### Keine DB-Aenderungen noetig

