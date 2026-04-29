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
 * Deterministic short hash (8 hex chars) — sync, no Web Crypto required.
 * Used as a visual integrity marker on the confirmation stamp.
 */
const shortHash = (input: string): string => {
  let h1 = 0xdeadbeef ^ 0;
  let h2 = 0x41c6ce57 ^ 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const a = (h2 >>> 0).toString(16).padStart(8, "0");
  const b = (h1 >>> 0).toString(16).padStart(8, "0");
  return (a + b).slice(0, 16).toUpperCase();
};

export const buildConfirmationCode = (opts: ConfirmationFooterData): string => {
  const raw = `${opts.logId}|${opts.confirmedAt.toISOString()}|${opts.fullName}`;
  const h = shortHash(raw);
  // Format: XXXX-XXXX-XXXX-XXXX
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}`;
};

/**
 * Draws a green "EINGEREICHT" certification stamp on every page (top-right),
 * including the confirmation code, timestamp and signer name.
 * Should ONLY be called for final/submitted documents — never for previews.
 */
export function drawSubmissionStamp(doc: jsPDF, opts: ConfirmationFooterData) {
  const code = buildConfirmationCode(opts);
  const total = doc.getNumberOfPages();
  const pw = doc.internal.pageSize.getWidth();

  // Stamp box dimensions
  const w = 62;
  const h = 26;
  const x = pw - 15 - w;
  const y = 10;

  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.saveGraphicsState();
    // @ts-expect-error GState exists at runtime
    doc.setGState(new doc.GState({ opacity: 0.92 }));

    // Outer double border (stamp look)
    doc.setDrawColor(16, 122, 87); // emerald-700
    doc.setLineWidth(0.8);
    doc.roundedRect(x, y, w, h, 2, 2, "S");
    doc.setLineWidth(0.3);
    doc.roundedRect(x + 1.2, y + 1.2, w - 2.4, h - 2.4, 1.5, 1.5, "S");

    // Title
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(16, 122, 87);
    doc.text("✓ EINGEREICHT", x + w / 2, y + 6.5, { align: "center", baseline: "middle" });

    // Subtitle
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    doc.setTextColor(60);
    doc.text("Elektronisch autorisiert", x + w / 2, y + 11, { align: "center", baseline: "middle" });

    // Code
    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.setTextColor(16, 122, 87);
    doc.text(code, x + w / 2, y + 16, { align: "center", baseline: "middle" });

    // Timestamp
    doc.setFont("helvetica", "normal");
    doc.setFontSize(5.5);
    doc.setTextColor(100);
    doc.text(formatUtcTimestamp(opts.confirmedAt), x + w / 2, y + 20, { align: "center", baseline: "middle" });
    doc.text(`Signatar: ${(opts.fullName || "—").slice(0, 32)}`, x + w / 2, y + 23, { align: "center", baseline: "middle" });

    doc.restoreGraphicsState();
  }
}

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
  const code = buildConfirmationCode(opts);
  const lines = [
    truncate(`Elektronisch autorisiert durch: ${opts.fullName || "—"}`),
    `Autorisierungszeitpunkt: ${formatUtcTimestamp(opts.confirmedAt)}`,
    truncate(`Dokument-ID: ${opts.logId}`),
    `Bestätigungscode: ${code}`,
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
  const code = buildConfirmationCode(opts);
  const lines = [
    truncate(`Elektronisch autorisiert durch: ${opts.fullName || "—"}`),
    `Autorisierungszeitpunkt: ${formatUtcTimestamp(opts.confirmedAt)}`,
    truncate(`Dokument-ID: ${opts.logId}`),
    `Bestätigungscode: ${code}`,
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
