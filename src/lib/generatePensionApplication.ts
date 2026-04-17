import { PDFDocument, StandardFonts, rgb, PDFFont, PDFPage } from "pdf-lib";

export interface PensionApplicationData {
  parentName: string;
  parentAddress: string;
  parentCity: string;
  parentPostalCode: string;
  rvNumber: string;
  childName: string;
  childInsuranceNumber: string;
  childCareLevel: number | null;
  careStartDate: string; // YYYY-MM-DD
  worksUnder30h: boolean;
  healthInsurance: string;
  signatureDataUrl?: string | null;
}

const A4 = { w: 595.28, h: 841.89 };
const M = 50; // margin

const formatDateDE = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
};

const drawLabel = (page: PDFPage, font: PDFFont, text: string, x: number, y: number, size = 9) => {
  page.drawText(text, { x, y, size, font, color: rgb(0.4, 0.4, 0.4) });
};

const drawValue = (page: PDFPage, font: PDFFont, text: string, x: number, y: number, size = 11) => {
  page.drawText(text || "—", { x, y, size, font, color: rgb(0, 0, 0) });
};

const drawBox = (page: PDFPage, x: number, y: number, w: number, h: number) => {
  page.drawRectangle({ x, y, width: w, height: h, borderColor: rgb(0.7, 0.75, 0.85), borderWidth: 0.8 });
};

const drawCheckbox = (page: PDFPage, font: PDFFont, x: number, y: number, checked: boolean, label: string) => {
  page.drawRectangle({ x, y, width: 10, height: 10, borderColor: rgb(0, 0, 0), borderWidth: 1 });
  if (checked) {
    page.drawText("X", { x: x + 1.5, y: y + 1.5, size: 9, font });
  }
  page.drawText(label, { x: x + 16, y: y + 1, size: 10, font });
};

async function buildFormPage(pdf: PDFDocument, data: PensionApplicationData) {
  const page = pdf.addPage([A4.w, A4.h]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = A4.h - M;

  // Header
  page.drawText("Fragebogen V0060", { x: M, y, size: 18, font: bold });
  y -= 22;
  page.drawText("zur Rentenversicherungspflege gem. § 44 SGB XI", { x: M, y, size: 11, font, color: rgb(0.3, 0.3, 0.3) });
  y -= 24;
  page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 1, color: rgb(0.2, 0.5, 0.7) });
  y -= 24;

  // Section: Pflegeperson
  page.drawText("1. Angaben zur Pflegeperson", { x: M, y, size: 12, font: bold });
  y -= 18;

  const colW = (A4.w - M * 2 - 10) / 2;

  // Name
  drawBox(page, M, y - 30, A4.w - M * 2, 36);
  drawLabel(page, font, "Name, Vorname", M + 6, y - 6);
  drawValue(page, bold, data.parentName, M + 6, y - 22);
  y -= 44;

  // Adresse + PLZ/Ort
  drawBox(page, M, y - 30, colW, 36);
  drawLabel(page, font, "Straße, Hausnr.", M + 6, y - 6);
  drawValue(page, bold, data.parentAddress, M + 6, y - 22);

  drawBox(page, M + colW + 10, y - 30, colW, 36);
  drawLabel(page, font, "PLZ, Ort", M + colW + 16, y - 6);
  drawValue(page, bold, `${data.parentPostalCode} ${data.parentCity}`.trim(), M + colW + 16, y - 22);
  y -= 44;

  // RV-Nummer
  drawBox(page, M, y - 30, A4.w - M * 2, 36);
  drawLabel(page, font, "Rentenversicherungsnummer (12-stellig)", M + 6, y - 6);
  drawValue(page, bold, data.rvNumber, M + 6, y - 22, 13);
  y -= 56;

  // Section: Pflegebedürftige Person
  page.drawText("2. Angaben zur pflegebedürftigen Person (Kind)", { x: M, y, size: 12, font: bold });
  y -= 18;

  drawBox(page, M, y - 30, colW, 36);
  drawLabel(page, font, "Name des Kindes", M + 6, y - 6);
  drawValue(page, bold, data.childName, M + 6, y - 22);

  drawBox(page, M + colW + 10, y - 30, colW, 36);
  drawLabel(page, font, "Pflegegrad", M + colW + 16, y - 6);
  drawValue(page, bold, data.childCareLevel ? `PG ${data.childCareLevel}` : "—", M + colW + 16, y - 22);
  y -= 44;

  drawBox(page, M, y - 30, colW, 36);
  drawLabel(page, font, "Krankenkasse", M + 6, y - 6);
  drawValue(page, bold, data.healthInsurance, M + 6, y - 22);

  drawBox(page, M + colW + 10, y - 30, colW, 36);
  drawLabel(page, font, "Versichertennummer Kind", M + colW + 16, y - 6);
  drawValue(page, bold, data.childInsuranceNumber, M + colW + 16, y - 22);
  y -= 56;

  // Section: Pflegetätigkeit
  page.drawText("3. Angaben zur Pflegetätigkeit", { x: M, y, size: 12, font: bold });
  y -= 18;

  drawBox(page, M, y - 30, A4.w - M * 2, 36);
  drawLabel(page, font, "Pflege wird durchgeführt seit", M + 6, y - 6);
  drawValue(page, bold, formatDateDE(data.careStartDate), M + 6, y - 22);
  y -= 44;

  // Bestätigungen
  drawCheckbox(page, bold, M, y, true, "Ich pflege mindestens 10 Stunden pro Woche, verteilt auf mindestens 2 Tage.");
  y -= 18;
  drawCheckbox(page, bold, M, y, data.worksUnder30h, "Ich bin nicht mehr als 30 Stunden pro Woche erwerbstätig.");
  y -= 18;
  drawCheckbox(page, bold, M, y, true, "Die Pflege erfolgt nicht erwerbsmäßig.");
  y -= 36;

  // Unterschrift
  page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.5, color: rgb(0.7, 0.7, 0.7) });
  y -= 20;
  drawBox(page, M, y - 50, colW, 60);
  drawLabel(page, font, "Ort, Datum", M + 6, y - 10);
  drawValue(page, bold, `${data.parentCity}, ${formatDateDE(new Date().toISOString().slice(0, 10))}`, M + 6, y - 38);

  drawBox(page, M + colW + 10, y - 50, colW, 60);
  drawLabel(page, font, "Unterschrift Pflegeperson", M + colW + 16, y - 10);

  // Footer
  page.drawText("Generiert über inkludly · Bitte ausgefüllt unterschrieben an die Pflegekasse senden.", {
    x: M, y: 30, size: 8, font, color: rgb(0.5, 0.5, 0.5),
  });
}

async function buildLetterPage(pdf: PDFDocument, data: PensionApplicationData) {
  const page = pdf.addPage([A4.w, A4.h]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = A4.h - M;

  // Absender (klein, oben)
  page.drawText(data.parentName, { x: M, y, size: 9, font });
  y -= 12;
  page.drawText(data.parentAddress, { x: M, y, size: 9, font });
  y -= 12;
  page.drawText(`${data.parentPostalCode} ${data.parentCity}`, { x: M, y, size: 9, font });
  y -= 50;

  // Empfänger
  page.drawText("An die Pflegekasse", { x: M, y, size: 11, font });
  y -= 14;
  if (data.healthInsurance && data.healthInsurance.trim()) {
    page.drawText(data.healthInsurance, { x: M, y, size: 11, font });
  } else {
    page.drawText("(Bitte hier die Adresse deiner Pflegekasse eintragen)", {
      x: M, y, size: 10, font, color: rgb(0.55, 0.55, 0.55),
    });
  }
  y -= 60;

  // Datum
  page.drawText(`${data.parentCity}, ${formatDateDE(new Date().toISOString().slice(0, 10))}`, {
    x: A4.w - M - 150, y, size: 10, font,
  });
  y -= 40;

  // Betreff
  page.drawText(`Antrag auf Rentenversicherungspflicht nach § 44 SGB XI`, { x: M, y, size: 11, font: bold });
  y -= 14;
  page.drawText(`für ${data.childName} · Versichertennummer: ${data.childInsuranceNumber || "(noch nicht hinterlegt)"}`, {
    x: M, y, size: 10, font,
  });
  y -= 36;

  // Anrede
  page.drawText("Sehr geehrte Damen und Herren,", { x: M, y, size: 11, font });
  y -= 24;

  // Body
  const lines = [
    `anbei erhalten Sie den ausgefüllten Fragebogen V0060 zur Rentenversicherungspflege`,
    `für mein Kind ${data.childName}.`,
    "",
    `Da ich die Pflege seit ${formatDateDE(data.careStartDate)} im Umfang von mindestens`,
    `10 Stunden pro Woche übernehme und weniger als 30 Stunden erwerbstätig bin,`,
    `bitte ich um Prüfung und Anmeldung bei der Deutschen Rentenversicherung.`,
    "",
    `Bitte bestätigen Sie mir die Anmeldung schriftlich.`,
    "",
    `Für Rückfragen stehe ich Ihnen gerne zur Verfügung.`,
    "",
    `Mit freundlichen Grüßen`,
  ];

  for (const line of lines) {
    page.drawText(line, { x: M, y, size: 11, font });
    y -= 16;
  }

  y -= 40;

  // Embed signature image (if available) just above the signature line
  if (data.signatureDataUrl && data.signatureDataUrl.startsWith("data:image")) {
    try {
      const base64 = data.signatureDataUrl.split(",")[1] ?? "";
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const isPng = data.signatureDataUrl.includes("image/png");
      const img = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
      const sigW = 140;
      const sigH = 50;
      page.drawImage(img, { x: M, y: y, width: sigW, height: sigH });
    } catch {
      // ignore — fall back to empty signature line
    }
  }

  page.drawLine({ start: { x: M, y }, end: { x: M + 220, y }, thickness: 0.5 });
  y -= 14;
  page.drawText(data.parentName, { x: M, y, size: 10, font });

  // Anlage
  y -= 40;
  page.drawText("Anlage: Ausgefüllter Fragebogen V0060", { x: M, y, size: 10, font: bold });

  // Footer
  page.drawText("Generiert über inkludly", {
    x: M, y: 30, size: 8, font, color: rgb(0.5, 0.5, 0.5),
  });
}

export async function generatePensionApplicationPDF(data: PensionApplicationData): Promise<Blob> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Rentenantrag V0060 — ${data.parentName}`);
  pdf.setAuthor("inkludly");

  // Letter first (Anschreiben), then Form (V0060)
  await buildLetterPage(pdf, data);
  await buildFormPage(pdf, data);

  const bytes = await pdf.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}

export function downloadPDF(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
