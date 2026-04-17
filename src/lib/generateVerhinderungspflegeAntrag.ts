import jsPDF from "jspdf";

export interface VerhinderungspflegeData {
  pflegebeduerftiger: {
    name: string;
    geburtsdatum: string;
    strasse: string;
    plz: string;
    ort: string;
    pflegegrad: string;
    pflegekasse: string;
    versichertennummer: string;
  };
  zeitraum: {
    von: string;
    bis: string;
  };
  grund: string;
  ersatzpflegeperson: {
    name: string;
    strasse: string;
    plz: string;
    ort: string;
    verwandtschaftsgrad: string;
  };
  kosten: {
    proTag: string;
    gesamt: string;
  };
  unterschriftsdatum: string;
  antragstellerName: string;
  signatureDataUrl?: string | null;
}

export function generateVerhinderungspflegeAntrag(data: VerhinderungspflegeData) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pw = 210;
  const ml = 25;
  const mr = 20;
  const cw = pw - ml - mr;
  let y = 20;

  const setFont = (style: "normal" | "bold", size: number) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
  };

  const drawLine = (yPos: number) => {
    doc.setDrawColor(0);
    doc.setLineWidth(0.3);
    doc.line(ml, yPos, pw - mr, yPos);
  };

  const labelValue = (label: string, value: string, xLabel: number, xValue: number, yPos: number) => {
    setFont("normal", 8);
    doc.setTextColor(100);
    doc.text(label, xLabel, yPos);
    setFont("normal", 10);
    doc.setTextColor(0);
    doc.text(value || "—", xValue, yPos);
  };

  // Header
  setFont("normal", 9);
  doc.setTextColor(100);
  doc.text("An die", ml, y);
  y += 5;
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text(data.pflegebeduerftiger.pflegekasse || "[Name der Pflegekasse]", ml, y);
  y += 12;

  // Title
  drawLine(y);
  y += 8;
  setFont("bold", 14);
  doc.setTextColor(0);
  doc.text("Antrag auf Leistungen der Verhinderungspflege", ml, y);
  y += 6;
  setFont("normal", 10);
  doc.setTextColor(80);
  doc.text("gemäß § 39 SGB XI", ml, y);
  y += 4;
  drawLine(y);
  y += 10;

  // Section 1: Pflegebedürftige Person
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text("1. Angaben zur pflegebedürftigen Person", ml, y);
  y += 8;

  const col2 = ml + cw / 2 + 5;

  labelValue("Name, Vorname", data.pflegebeduerftiger.name, ml, ml, y + 4);
  labelValue("Geburtsdatum", data.pflegebeduerftiger.geburtsdatum, col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("Straße, Hausnummer", data.pflegebeduerftiger.strasse, ml, ml, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("PLZ", data.pflegebeduerftiger.plz, ml, ml, y + 4);
  labelValue("Ort", data.pflegebeduerftiger.ort, col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("Pflegegrad", data.pflegebeduerftiger.pflegegrad, ml, ml, y + 4);
  labelValue("Versichertennummer", data.pflegebeduerftiger.versichertennummer, col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 10;

  // Section 2: Zeitraum
  setFont("bold", 11);
  doc.text("2. Zeitraum der Verhinderungspflege", ml, y);
  y += 8;

  labelValue("Von", data.zeitraum.von, ml, ml, y + 4);
  labelValue("Bis", data.zeitraum.bis, col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("Grund der Verhinderung", data.grund, ml, ml, y + 4);
  y += 11;
  drawLine(y); y += 10;

  // Section 3: Ersatzpflegeperson
  setFont("bold", 11);
  doc.text("3. Angaben zur Ersatzpflegeperson", ml, y);
  y += 8;

  labelValue("Name, Vorname", data.ersatzpflegeperson.name, ml, ml, y + 4);
  labelValue("Verwandtschaftsgrad", data.ersatzpflegeperson.verwandtschaftsgrad || "keiner", col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("Straße, Hausnummer", data.ersatzpflegeperson.strasse, ml, ml, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("PLZ", data.ersatzpflegeperson.plz, ml, ml, y + 4);
  labelValue("Ort", data.ersatzpflegeperson.ort, col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 10;

  // Section 4: Kosten
  setFont("bold", 11);
  doc.text("4. Kosten der Ersatzpflege", ml, y);
  y += 8;

  labelValue("Kosten pro Tag (€)", data.kosten.proTag, ml, ml, y + 4);
  labelValue("Gesamtkosten (€)", data.kosten.gesamt, col2, col2, y + 4);
  y += 11;
  drawLine(y); y += 3;

  // Info box
  setFont("normal", 8);
  doc.setTextColor(100);
  const hinweis = "Hinweis: Der Höchstbetrag für Verhinderungspflege beträgt 1.612 € pro Kalenderjahr. Nicht verbrauchte Mittel der Kurzzeitpflege (max. 806 €) können zusätzlich genutzt werden.";
  const lines = doc.splitTextToSize(hinweis, cw);
  doc.text(lines, ml, y + 3);
  y += lines.length * 4 + 8;

  // Section 5: Unterschrift
  drawLine(y); y += 10;
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text("5. Erklärung und Unterschrift", ml, y);
  y += 7;

  setFont("normal", 9);
  doc.setTextColor(60);
  const erklaerung = "Ich versichere, dass die vorstehenden Angaben wahrheitsgemäß sind. Mir ist bekannt, dass zu Unrecht erhaltene Leistungen zurückzuzahlen sind.";
  const elines = doc.splitTextToSize(erklaerung, cw);
  doc.text(elines, ml, y);
  y += elines.length * 4.5 + 12;

  // Signature line
  labelValue("Ort, Datum", data.unterschriftsdatum, ml, ml, y + 4);
  y += 15;

  // Embed signature image (if available) just above the signature line
  if (data.signatureDataUrl && data.signatureDataUrl.startsWith("data:image")) {
    try {
      const sigW = 50;
      const sigH = 18;
      const sigX = pw - mr - sigW;
      doc.addImage(data.signatureDataUrl, "PNG", sigX, y - sigH + 2, sigW, sigH);
    } catch {
      // ignore — fall back to empty signature line
    }
  }

  drawLine(y);
  y += 5;
  setFont("normal", 8);
  doc.setTextColor(100);
  doc.text("Unterschrift des Antragstellers / der Antragstellerin", ml, y);
  if (data.antragstellerName) {
    setFont("normal", 9);
    doc.setTextColor(0);
    doc.text(data.antragstellerName, pw - mr, y, { align: "right" });
  }

  // Footer
  setFont("normal", 7);
  doc.setTextColor(150);
  doc.text("Erstellt mit SpezialSitter · www.spezialsitter.de", ml, 285);

  doc.save(`Antrag_Verhinderungspflege_${data.pflegebeduerftiger.name.replace(/\s/g, "_")}.pdf`);
}
