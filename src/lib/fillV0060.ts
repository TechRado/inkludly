import { PDFDocument, PDFCheckBox, PDFTextField } from "pdf-lib";
import { composeStreetLine } from "./addressFormat";
import { drawConfirmationFooterPdfLib } from "./pdfFooter";

export interface V0060FillData {
  parentFullName: string;
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  rvNumber: string;
  careStartDate: string; // YYYY-MM-DD
  confirmation: {
    fullName: string;
    confirmedAt: Date;
    logId: string;
  };
}

const URL_V0060 = "/forms/V0060_DRV.pdf";

const formatDateDE = (iso: string): string => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d}.${m}.${y}`;
};

/** DRV-Datumsformat in 8-Zeichen-Feldern: DDMMYYYY ohne Trenner. */
const formatDateDRVCompact = (iso: string): string => {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d}${m}${y}`;
};

/** Splittet "Anna Maria Schmidt" → { vorname: "Anna Maria", nachname: "Schmidt" } */
const splitName = (full: string): { vorname: string; nachname: string } => {
  const trimmed = (full ?? "").trim();
  if (!trimmed) return { vorname: "", nachname: "" };
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return { vorname: "", nachname: parts[0] };
  const nachname = parts.pop()!;
  return { vorname: parts.join(" "), nachname };
};

/**
 * Lädt das offizielle DRV-V0060, befüllt die Felder, die wir kennen,
 * und stempelt einen Confirmation-Footer drauf.
 *
 * Wichtig: V0060 hat 61 Formularfelder. Wir füllen nur die relevanten
 * Stammdaten + den Pflege-Anlass. Den Rest muss der/die Antragsteller:in
 * selbst prüfen / ergänzen, bevor an die DRV gesendet wird.
 */
export async function fillV0060(data: V0060FillData): Promise<Blob> {
  const res = await fetch(URL_V0060);
  if (!res.ok) {
    throw new Error(
      `Offizielles V0060-Formular konnte nicht geladen werden (HTTP ${res.status}).`,
    );
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  const pdf = await PDFDocument.load(bytes);
  const form = pdf.getForm();

  const { vorname, nachname } = splitName(data.parentFullName);
  const street = composeStreetLine(data.street, data.houseNumber);
  const careDateCompact = formatDateDRVCompact(data.careStartDate);

  const setText = (name: string, value: string) => {
    try {
      const field = form.getField(name);
      if (field instanceof PDFTextField) {
        const max = field.getMaxLength();
        const safe =
          max && max > 0 && (value ?? "").length > max
            ? (value ?? "").slice(0, max)
            : (value ?? "");
        field.setText(safe);
      }
    } catch {
      // Feld nicht vorhanden in dieser Formular-Version → still ignorieren
    }
  };

  const checkBox = (name: string) => {
    try {
      const field = form.getField(name);
      if (field instanceof PDFCheckBox) {
        field.check();
      }
    } catch {
      // ignore
    }
  };

  // Stammdaten Antragsteller:in
  setText("Q_PAF_Vers_Name", nachname);
  setText("Q_PAF_Vers_Vorname", vorname);
  setText("Q_PAF_Vers_Straße_Postfach", street);
  setText("Q_PAF_Vers_PLZ", data.postalCode ?? "");
  setText("Q_PAF_Vers_Wohnort", data.city ?? "");
  setText("PAF_VSNR_trim", (data.rvNumber ?? "").replace(/\s/g, ""));

  // Anlass: freiwillige Versicherung wegen Pflegetätigkeit
  if (careDateCompact) {
    checkBox("AW_BEGINN_FRW_PFLEGE");
    setText("VERS_DAT_PFLEGE_1", careDateCompact);
  }

  // Felder bleiben editierbar — Nutzer:in kann ergänzen / korrigieren
  // (kein form.flatten()).

  // Confirmation-Footer auf jede Seite stempeln
  await drawConfirmationFooterPdfLib(pdf, {
    fullName: data.confirmation.fullName || data.parentFullName,
    confirmedAt: data.confirmation.confirmedAt,
    logId: data.confirmation.logId,
  });

  pdf.setTitle(`V0060 (vorausgefüllt) — ${data.parentFullName}`);
  pdf.setAuthor("inkludly");

  const out = await pdf.save();
  return new Blob([out as BlobPart], { type: "application/pdf" });
}
