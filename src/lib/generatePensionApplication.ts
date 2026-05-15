import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { composePlzCity } from "./addressFormat";
import { drawConfirmationFooterPdfLib } from "./pdfFooter";

export interface PflegekasseLetterData {
  parentName: string;
  parentAddress: string;
  parentCity: string;
  parentPostalCode: string;
  childName: string;
  childInsuranceNumber: string;
  careStartDate: string; // YYYY-MM-DD
  healthInsurance: string;
  confirmation: {
    fullName: string;
    confirmedAt: Date;
    logId: string;
  };
}

const A4 = { w: 595.28, h: 841.89 };
const M = 50;

const formatDateDE = (iso: string) => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
};

/**
 * Anschreiben an die Pflegekasse als Begleitdokument zum offiziellen V0060.
 * Die Pflegekasse meldet die pflegende Person bei der DRV an — das V0060 selbst
 * geht direkt an die DRV.
 */
export async function generatePflegekasseLetter(
  data: PflegekasseLetterData,
): Promise<Blob> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Anschreiben Pflegekasse — ${data.parentName}`);
  pdf.setAuthor("inkludly");

  const page = pdf.addPage([A4.w, A4.h]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = A4.h - M;

  // Absender
  page.drawText(data.parentName, { x: M, y, size: 9, font });
  y -= 12;
  page.drawText(
    data.parentAddress || "(Adresse bitte vor dem Versand ergänzen)",
    {
      x: M,
      y,
      size: 9,
      font,
      color: data.parentAddress ? rgb(0, 0, 0) : rgb(0.6, 0.4, 0.1),
    },
  );
  y -= 12;
  page.drawText(composePlzCity(data.parentPostalCode, data.parentCity), {
    x: M,
    y,
    size: 9,
    font,
  });
  y -= 50;

  // Empfänger
  page.drawText("An die Pflegekasse", { x: M, y, size: 11, font });
  y -= 14;
  if (data.healthInsurance && data.healthInsurance.trim()) {
    page.drawText(data.healthInsurance, { x: M, y, size: 11, font });
  } else {
    page.drawText("→ Adresse deiner Pflegekasse bitte vor dem Versand eintragen", {
      x: M,
      y,
      size: 10,
      font,
      color: rgb(0.55, 0.55, 0.55),
    });
  }
  y -= 60;

  // Datum
  page.drawText(
    `${data.parentCity}, ${formatDateDE(new Date().toISOString().slice(0, 10))}`,
    { x: A4.w - M - 150, y, size: 10, font },
  );
  y -= 40;

  // Betreff
  page.drawText(
    "Meldung als Pflegeperson zur Rentenversicherung gem. § 44 SGB XI",
    { x: M, y, size: 11, font: bold },
  );
  y -= 14;
  page.drawText(
    `für ${data.childName} · Versichertennummer: ${data.childInsuranceNumber || "(noch nicht hinterlegt)"}`,
    { x: M, y, size: 10, font },
  );
  y -= 36;

  page.drawText("Sehr geehrte Damen und Herren,", { x: M, y, size: 11, font });
  y -= 24;

  const lines = [
    `hiermit teile ich Ihnen mit, dass ich seit ${formatDateDE(data.careStartDate)} die Pflege`,
    `meines Kindes ${data.childName} im Umfang von mindestens 10 Stunden pro Woche`,
    `(verteilt auf mindestens zwei Tage) übernehme und nicht mehr als 30 Stunden pro`,
    `Woche erwerbstätig bin.`,
    "",
    `Bitte melden Sie mich daher als rentenversicherungspflichtige Pflegeperson bei`,
    `der Deutschen Rentenversicherung an und übermitteln mir eine schriftliche`,
    `Bestätigung.`,
    "",
    `Den ausgefüllten DRV-Fragebogen V0060 reiche ich parallel direkt bei der`,
    `Deutschen Rentenversicherung ein.`,
    "",
    `Für Rückfragen stehe ich Ihnen gerne zur Verfügung.`,
    "",
    `Mit freundlichen Grüßen`,
  ];

  for (const line of lines) {
    page.drawText(line, { x: M, y, size: 11, font });
    y -= 16;
  }

  y -= 30;
  page.drawText(data.parentName, { x: M, y, size: 11, font: bold });
  y -= 14;
  page.drawText("(elektronisch autorisiert — siehe Fußzeile)", {
    x: M,
    y,
    size: 9,
    font,
    color: rgb(0.45, 0.45, 0.45),
  });

  await drawConfirmationFooterPdfLib(pdf, {
    fullName: data.confirmation.fullName || data.parentName,
    confirmedAt: data.confirmation.confirmedAt,
    logId: data.confirmation.logId,
  });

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
