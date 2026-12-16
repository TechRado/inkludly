import jsPDF from "jspdf";
import { normWhitespace } from "./addressFormat";
import { drawConfirmationFooter, drawSubmissionStamp } from "./pdfFooter";
import { GEMEINSAMER_JAHRESBETRAG } from "./careBudgets2026";
import { isFeatureEnabled } from "./featureFlags";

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
  /** Required: legal confirmation written to confirmation_logs before generation. */
  confirmation: {
    fullName: string;
    confirmedAt: Date;
    logId: string;
  };
  /** Optional: PNG data-URL of the antragsteller (Pflegeperson) signature — automatisch eingebettet. */
  antragstellerSignaturePng?: string | null;
}

export function generateVerhinderungspflegeAntrag(data: VerhinderungspflegeData): Blob {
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
  doc.text("gemäß § 39 i. V. m. § 42a SGB XI (Gemeinsamer Jahresbetrag)", ml, y);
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

  labelValue("Straße, Hausnummer", normWhitespace(data.pflegebeduerftiger.strasse), ml, ml, y + 4);
  y += 11;
  drawLine(y); y += 1;

  // Einheitliche Anzeige PLZ + Ort: PLZ ohne Leerzeichen, Trim
  labelValue("PLZ", normWhitespace(data.pflegebeduerftiger.plz).replace(/\s+/g, ""), ml, ml, y + 4);
  labelValue("Ort", normWhitespace(data.pflegebeduerftiger.ort), col2, col2, y + 4);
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
  labelValue("Verwandtschaftsgrad", data.ersatzpflegeperson.verwandtschaftsgrad || "nicht angegeben", col2, col2, y + 4);
  setFont("normal", 7);
  doc.setTextColor(140);
  doc.text(
    "Hinweis: Bei Verwandten 1./2. Grades gilt der reduzierte Kostensatz.",
    col2,
    y + 8
  );
  doc.setTextColor(0);
  y += 11;
  drawLine(y); y += 1;

  labelValue("Straße, Hausnummer", normWhitespace(data.ersatzpflegeperson.strasse), ml, ml, y + 4);
  y += 11;
  drawLine(y); y += 1;

  labelValue("PLZ", normWhitespace(data.ersatzpflegeperson.plz).replace(/\s+/g, ""), ml, ml, y + 4);
  labelValue("Ort", normWhitespace(data.ersatzpflegeperson.ort), col2, col2, y + 4);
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

  if (isFeatureEnabled("calculatorRules2027Approved")) {
    setFont("normal", 8);
    doc.setTextColor(100);
    const hinweis = `Hinweis: Seit 01.07.2025 (§ 42a SGB XI) gilt ein gemeinsamer Jahresbetrag von ${GEMEINSAMER_JAHRESBETRAG.toLocaleString("de-DE")} € für Verhinderungs- und Kurzzeitpflege. Beide Leistungen werden aus einem flexiblen Topf finanziert — ein separater Transfer entfällt.`;
    const lines = doc.splitTextToSize(hinweis, cw);
    doc.text(lines, ml, y + 3);
    y += lines.length * 4 + 8;
  }

  // Section 5: Erklärung (no handwritten signature anymore)
  drawLine(y); y += 10;
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text("5. Erklärung", ml, y);
  y += 7;

  setFont("normal", 9);
  doc.setTextColor(60);
  const erklaerung = "Ich versichere, dass die vorstehenden Angaben wahrheitsgemäß sind. Mir ist bekannt, dass zu Unrecht erhaltene Leistungen zurückzuzahlen sind. Dieses Dokument wurde elektronisch autorisiert — die Autorisierungs-Details sind im Fußzeilen-Block dieses Dokuments aufgeführt.";
  const elines = doc.splitTextToSize(erklaerung, cw);
  doc.text(elines, ml, y);
  y += elines.length * 4.5 + 8;

  labelValue("Ort, Datum", data.unterschriftsdatum, ml, ml, y + 4);
  y += 14;

  // Unterschrift Antragsteller (Pflegeperson) — automatisch eingebettet, falls vorhanden
  if (data.antragstellerSignaturePng) {
    try {
      doc.addImage(data.antragstellerSignaturePng, "PNG", ml, y, 55, 18);
    } catch (err) {
      console.warn("[Verhinderungspflege PDF] signature embed failed", err);
    }
  }
  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  doc.line(ml, y + 20, ml + 70, y + 20);
  setFont("normal", 8);
  doc.setTextColor(100);
  doc.text("Unterschrift Antragsteller:in", ml, y + 24);
  setFont("normal", 9);
  doc.setTextColor(0);
  doc.text(data.antragstellerName || "—", ml, y + 28);
  y += 32;

  // Footer (every page) — replaces previous brand footer + handwritten signature
  drawConfirmationFooter(doc, {
    fullName: data.confirmation.fullName || data.antragstellerName,
    confirmedAt: data.confirmation.confirmedAt,
    logId: data.confirmation.logId,
  });

  // Final certification stamp (top-right, every page)
  drawSubmissionStamp(doc, {
    fullName: data.confirmation.fullName || data.antragstellerName,
    confirmedAt: data.confirmation.confirmedAt,
    logId: data.confirmation.logId,
  });

  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
