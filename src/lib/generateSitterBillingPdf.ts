import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface SitterBillingEntry {
  date: string;        // ISO date "YYYY-MM-DD"
  startTime: string;   // "HH:MM"
  endTime: string;     // "HH:MM"
  hours: number;
  amount: number;      // EUR
  source: "booking" | "manual_tracking";
}

export interface SitterBillingInput {
  child: {
    name: string;
    birthYear: number | null;
    careLevel: number | null;
    insuranceNumber: string;
  };
  parent: {
    name: string;
    address: string;
    plz: string;
    city: string;
    iban: string;
  };
  sitter: {
    name: string;
    address: string;
    plz: string;
    city: string;
    hourlyRate: number;
  };
  healthInsurance: string;
  periodStart: string;  // ISO date
  periodEnd: string;    // ISO date
  entries: SitterBillingEntry[];
  parentSignature?: string | null;  // dataURL
  sitterSignature?: string | null;  // dataURL
}

const fmtDate = (iso: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
};

export function generateSitterBillingPdf(data: SitterBillingInput): { blob: Blob; filename: string } {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pw = 210;
  const ph = 297;
  const ml = 20;
  const mr = 20;
  const cw = pw - ml - mr;
  let y = 20;

  const setFont = (style: "normal" | "bold", size: number) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
  };
  const drawLine = (yPos: number) => {
    doc.setDrawColor(180);
    doc.setLineWidth(0.3);
    doc.line(ml, yPos, pw - mr, yPos);
  };

  // ============================================================
  // PAGE 1 — Formelles Anschreiben an die Pflegekasse
  // ============================================================

  // Absender oben rechts
  setFont("normal", 9);
  doc.setTextColor(80);
  const senderLines = [
    data.parent.name || "—",
    data.parent.address || "",
    [data.parent.plz, data.parent.city].filter(Boolean).join(" "),
  ].filter(Boolean);
  let senderY = y;
  senderLines.forEach((line) => {
    doc.text(line, pw - mr, senderY, { align: "right" });
    senderY += 4.5;
  });

  // Empfänger oben links
  setFont("normal", 9);
  doc.setTextColor(100);
  doc.text("An die Pflegekasse", ml, y); y += 5;
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text(data.healthInsurance || "[Name der Pflegekasse]", ml, y); y += 5;
  setFont("normal", 10);
  doc.setTextColor(80);
  doc.text("— Sachbearbeitung Verhinderungspflege /", ml, y); y += 4.5;
  doc.text("  Entlastungsbetrag —", ml, y); y += 12;

  // Datum (rechts)
  const today = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "long", year: "numeric" });
  setFont("normal", 9);
  doc.setTextColor(80);
  doc.text(today, pw - mr, y, { align: "right" });
  y += 10;

  // Betreff
  setFont("bold", 12);
  doc.setTextColor(0);
  doc.text("Antrag auf Erstattung gemäß § 39 / § 45a SGB XI", ml, y); y += 5;
  setFont("normal", 9);
  doc.setTextColor(80);
  doc.text(`Versicherte/r: ${data.child.name}`, ml, y); y += 4.5;
  doc.text(`Versichertennummer: ${data.child.insuranceNumber || "—"}`, ml, y); y += 4.5;
  if (data.child.careLevel) {
    doc.text(`Pflegegrad: ${data.child.careLevel}`, ml, y); y += 4.5;
  }
  doc.text(`Abrechnungszeitraum: ${fmtDate(data.periodStart)} – ${fmtDate(data.periodEnd)}`, ml, y);
  y += 10;

  // Anrede + Anschreiben
  setFont("normal", 11);
  doc.setTextColor(0);
  doc.text("Sehr geehrte Damen und Herren,", ml, y); y += 8;

  setFont("normal", 10);
  doc.setTextColor(40);
  const bodyText =
    "hiermit reiche ich die Dokumentation der erbrachten Entlastungsleistungen bzw. der " +
    "Verhinderungspflege für die o. g. versicherte Person ein. Die Daten wurden digital " +
    "über die Plattform inkludly erfasst und sind von beiden beteiligten Parteien " +
    "(Pflegeperson und Ersatzpflegeperson) per Unterschrift bestätigt worden.";
  const splitBody = doc.splitTextToSize(bodyText, cw);
  doc.text(splitBody, ml, y);
  y += splitBody.length * 5 + 4;

  const requestText =
    "Ich bitte um Prüfung und Erstattung des Gesamtbetrags entsprechend der beigefügten " +
    "Aufstellung (siehe Folgeseite) auf das von mir hinterlegte Konto.";
  const splitReq = doc.splitTextToSize(requestText, cw);
  doc.text(splitReq, ml, y);
  y += splitReq.length * 5 + 4;

  if (data.parent.iban) {
    setFont("bold", 10);
    doc.setTextColor(0);
    doc.text(`IBAN: ${data.parent.iban}`, ml, y);
    y += 8;
  }

  setFont("normal", 10);
  doc.setTextColor(40);
  doc.text("Für Rückfragen stehe ich Ihnen jederzeit gerne zur Verfügung.", ml, y); y += 10;
  doc.text("Mit freundlichen Grüßen", ml, y); y += 18;

  // Unterschriftslinie auf Deckblatt
  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  doc.line(ml, y, ml + 70, y);
  y += 4;
  setFont("normal", 9);
  doc.setTextColor(80);
  doc.text(data.parent.name || "—", ml, y);

  // Footer Deckblatt
  setFont("normal", 7);
  doc.setTextColor(150);
  doc.text(
    "Dieses Anschreiben wurde technisch über inkludly erstellt. inkludly erbringt keine Pflegeleistungen und keine Rechtsberatung.",
    ml, ph - 10, { maxWidth: cw },
  );

  // ============================================================
  // PAGE 2 — Leistungsnachweis
  // ============================================================
  doc.addPage();
  y = 20;

  // Header
  setFont("normal", 9);
  doc.setTextColor(100);
  doc.text("An die", ml, y); y += 5;
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text(data.healthInsurance || "[Name der Pflegekasse]", ml, y);
  y += 12;

  drawLine(y); y += 7;
  setFont("bold", 14);
  doc.text("Leistungsnachweis Verhinderungspflege", ml, y); y += 6;
  setFont("normal", 10);
  doc.setTextColor(80);
  doc.text("gemäß § 39 SGB XI", ml, y); y += 4;
  drawLine(y); y += 9;

  // Pflegebedürftige Person
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text("Pflegebedürftige Person", ml, y); y += 6;
  setFont("normal", 10);
  doc.text(`Name: ${data.child.name}`, ml, y); y += 5;
  if (data.child.birthYear) {
    doc.text(`Geburtsjahr: ${data.child.birthYear}`, ml, y); y += 5;
  }
  if (data.child.careLevel) {
    doc.text(`Pflegegrad: ${data.child.careLevel}`, ml, y); y += 5;
  }
  doc.text(`Versichertennummer: ${data.child.insuranceNumber || "—"}`, ml, y); y += 8;

  // Pflegeperson (Eltern)
  setFont("bold", 11);
  doc.text("Pflegeperson (Antragsteller:in)", ml, y); y += 6;
  setFont("normal", 10);
  doc.text(`Name: ${data.parent.name}`, ml, y); y += 5;
  if (data.parent.address || data.parent.city) {
    doc.text(`Anschrift: ${[data.parent.address, [data.parent.plz, data.parent.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}`, ml, y);
    y += 5;
  }
  if (data.parent.iban) {
    doc.text(`IBAN: ${data.parent.iban}`, ml, y); y += 5;
  }
  y += 3;

  // Ersatzpflegeperson (Sitter)
  setFont("bold", 11);
  doc.text("Ersatzpflegeperson", ml, y); y += 6;
  setFont("normal", 10);
  doc.text(`Name: ${data.sitter.name}`, ml, y); y += 5;
  if (data.sitter.address || data.sitter.city) {
    doc.text(`Anschrift: ${[data.sitter.address, [data.sitter.plz, data.sitter.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")}`, ml, y);
    y += 5;
  }
  doc.text(`Stundensatz: ${data.sitter.hourlyRate.toFixed(2).replace(".", ",")} €`, ml, y); y += 8;

  // Zeitraum
  setFont("bold", 11);
  doc.text(`Abrechnungszeitraum: ${fmtDate(data.periodStart)} – ${fmtDate(data.periodEnd)}`, ml, y);
  y += 8;

  // Tabelle der Einsätze
  const totalHours = data.entries.reduce((s, e) => s + e.hours, 0);
  const totalAmount = data.entries.reduce((s, e) => s + e.amount, 0);

  autoTable(doc, {
    startY: y,
    head: [["Datum", "Beginn", "Ende", "Std.", "Betrag (€)"]],
    body: data.entries.map((e) => [
      fmtDate(e.date),
      e.startTime,
      e.endTime,
      e.hours.toFixed(2).replace(".", ","),
      e.amount.toFixed(2).replace(".", ","),
    ]),
    foot: [[
      "Summe",
      "",
      "",
      totalHours.toFixed(2).replace(".", ","),
      totalAmount.toFixed(2).replace(".", ","),
    ]],
    theme: "grid",
    headStyles: { fillColor: [16, 122, 87], textColor: 255, fontStyle: "bold", fontSize: 9 },
    footStyles: { fillColor: [240, 253, 244], textColor: 0, fontStyle: "bold", fontSize: 10 },
    bodyStyles: { fontSize: 9, textColor: 40 },
    margin: { left: ml, right: mr },
    columnStyles: {
      3: { halign: "right" },
      4: { halign: "right" },
    },
  });

  // Position after table
  // @ts-expect-error jspdf-autotable adds lastAutoTable to doc
  y = (doc.lastAutoTable?.finalY ?? y) + 10;

  // Page break safety for signatures (~70mm needed)
  if (y > ph - 90) {
    doc.addPage();
    y = 25;
  }

  // Signatures: two columns
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text("Unterschriften", ml, y); y += 6;
  setFont("normal", 8);
  doc.setTextColor(100);
  doc.text(
    "Mit den Unterschriften wird die ordnungsgemäße Erbringung der oben aufgeführten Leistungen bestätigt.",
    ml, y, { maxWidth: cw },
  ); y += 8;

  const colW = (cw - 10) / 2;
  const col1X = ml;
  const col2X = ml + colW + 10;
  const sigBoxTop = y;
  const sigBoxH = 30;

  // Embed signatures (if provided)
  const tryAddSignature = (dataUrl: string | null | undefined, x: number) => {
    if (!dataUrl || !dataUrl.startsWith("data:image")) return false;
    try {
      const w = colW - 4;
      const h = sigBoxH - 4;
      doc.addImage(dataUrl, "PNG", x + 2, sigBoxTop + 2, w, h);
      return true;
    } catch {
      return false;
    }
  };

  tryAddSignature(data.parentSignature, col1X);
  tryAddSignature(data.sitterSignature, col2X);

  // Signature lines
  y = sigBoxTop + sigBoxH;
  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  doc.line(col1X, y, col1X + colW, y);
  doc.line(col2X, y, col2X + colW, y);

  y += 4;
  setFont("normal", 8);
  doc.setTextColor(100);
  doc.text("Unterschrift Pflegeperson", col1X, y);
  doc.text("Unterschrift Ersatzpflegeperson", col2X, y);
  y += 4;
  setFont("normal", 9);
  doc.setTextColor(0);
  doc.text(data.parent.name || "—", col1X, y);
  doc.text(data.sitter.name || "—", col2X, y);

  // Footer
  setFont("normal", 7);
  doc.setTextColor(150);
  doc.text("Erstellt mit SpezialSitter · www.spezialsitter.de", ml, ph - 10);

  const safeName = (data.sitter.name || "Sitter").replace(/[^a-zA-Z0-9_-]/g, "_");
  const filename = `Leistungsnachweis_${safeName}_${data.periodStart}_${data.periodEnd}.pdf`;
  const blob = doc.output("blob");
  return { blob, filename };
}
