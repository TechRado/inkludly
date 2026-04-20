import jsPDF from "jspdf";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

export interface ConfirmationFooterData {
  fullName: string;
  confirmedAt: Date;
  logId: string;
  appName?: string;
}

const formatUtcTimestamp = (d: Date): string => {
  const pad = (n: number) => String(n).padStart(2, "0");
  const dd = pad(d.getUTCDate());
  const mm = pad(d.getUTCMonth() + 1);
  const yyyy = d.getUTCFullYear();
  const hh = pad(d.getUTCHours());
  const mi = pad(d.getUTCMinutes());
  const ss = pad(d.getUTCSeconds());
  return `${dd}.${mm}.${yyyy} ${hh}:${mi}:${ss} UTC`;
};

/**
 * Draws a 4-line legal confirmation footer on EVERY page of a jsPDF document.
 * Replaces any prior brand footer.
 */
export function drawConfirmationFooter(doc: jsPDF, opts: ConfirmationFooterData) {
  const appName = opts.appName ?? "inkludly";
  const total = doc.getNumberOfPages();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const ml = 15;
  const mr = 15;
  const cw = pw - ml - mr;

  const truncate = (s: string, max = 80) =>
    s.length > max ? s.slice(0, max) + "…" : s;
  const lines = [
    truncate(`Elektronisch autorisiert durch: ${opts.fullName || "—"}`),
    `Autorisierungszeitpunkt: ${formatUtcTimestamp(opts.confirmedAt)}`,
    truncate(`Dokument-ID: ${opts.logId}`),
    `Erstellt mit: ${appName} – kein handschriftliches Dokument`,
  ];

  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    // Cover any existing footer text near the bottom with a white band
    doc.setFillColor(255, 255, 255);
    doc.rect(0, ph - 22, pw, 22, "F");

    // Thin separator line
    doc.setDrawColor(200);
    doc.setLineWidth(0.2);
    doc.line(ml, ph - 20, pw - mr, ph - 20);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(110);
    let y = ph - 16;
    for (const line of lines) {
      const wrapped = doc.splitTextToSize(line, cw);
      for (const w of wrapped) {
        doc.text(w, ml, y);
        y += 3.2;
      }
    }
  }
}

/**
 * Same idea for pdf-lib documents (used by V0060 generator).
 */
export async function drawConfirmationFooterPdfLib(pdf: PDFDocument, opts: ConfirmationFooterData) {
  const appName = opts.appName ?? "inkludly";
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const truncate = (s: string, max = 80) =>
    s.length > max ? s.slice(0, max) + "…" : s;
  const lines = [
    truncate(`Elektronisch autorisiert durch: ${opts.fullName || "—"}`),
    `Autorisierungszeitpunkt: ${formatUtcTimestamp(opts.confirmedAt)}`,
    truncate(`Dokument-ID: ${opts.logId}`),
    `Erstellt mit: ${appName} – kein handschriftliches Dokument`,
  ];

  const pages = pdf.getPages();
  for (const page of pages) {
    const { width } = page.getSize();
    const ml = 50;

    // White cover band over any existing footer
    page.drawRectangle({
      x: 0,
      y: 0,
      width,
      height: 56,
      color: rgb(1, 1, 1),
    });

    // Separator
    page.drawLine({
      start: { x: ml, y: 50 },
      end: { x: width - ml, y: 50 },
      thickness: 0.4,
      color: rgb(0.78, 0.78, 0.78),
    });

    let y = 40;
    for (const line of lines) {
      page.drawText(line, {
        x: ml,
        y,
        size: 7,
        font,
        color: rgb(0.43, 0.43, 0.43),
      });
      y -= 9;
    }
  }
}
