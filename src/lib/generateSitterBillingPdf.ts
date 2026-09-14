import jsPDF from "jspdf";
import { composeStreetLine, composePlzCity, composeAddressOneLine, normWhitespace } from "./addressFormat";
import autoTable from "jspdf-autotable";
import { drawConfirmationFooter, drawSubmissionStamp } from "./pdfFooter";

export interface SitterBillingEntry {
  date: string;        // ISO date "YYYY-MM-DD"
  startTime: string;   // "HH:MM"
  endTime: string;     // "HH:MM"
  endsNextDay?: boolean; // Endzeit liegt am Folgetag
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
    /** Legacy: ggf. zusammengesetzte Adresse — wird genutzt, wenn street/houseNumber leer sind. */
    address: string;
    /** Strukturierte Adresse — bevorzugt für PDF-Ausgabe. */
    street?: string;
    houseNumber?: string;
    plz: string;
    city: string;
    iban: string;
  };
  sitter: {
    name: string;
    /** Legacy single-line — Fallback. */
    address: string;
    /** Strukturierte Adresse — bevorzugt. */
    street?: string;
    houseNumber?: string;
    plz: string;
    city: string;
    hourlyRate: number;
    /** Optional: Steuer-ID der Ersatzpflegeperson */
    taxId?: string;
    /** Optional: Geburtsdatum (ISO yyyy-mm-dd) */
    birthDate?: string | null;
    /** Optional: Telefonnummer für Rückfragen der Kasse */
    phone?: string;
    /** Optional: E-Mail-Adresse */
    email?: string;
    /** Qualifikations-Kategorie der Ersatzpflegeperson — Pflicht für TK-Plausibilität. */
    qualificationLabel?: string;
    /** Freitext-Beschreibung der Qualifikation. */
    qualificationDescription?: string;
  };
  healthInsurance: string;
  /** Optional: Mehrzeilige Postanschrift der Pflegekasse */
  healthInsuranceAddress?: string;
  /** Optional: E-Mail-Adresse der Pflegekasse */
  healthInsuranceEmail?: string;
  /** Verwandtschaftsverhältnis Ersatzpflegeperson zur pflegebedürftigen Person.
   *  Pflichtangabe für die Pflegekasse — entscheidet über die Erstattungshöhe. */
  sitterRelationship: {
    isRelated: boolean;
    /** Falls verwandt: konkrete Beziehung (z. B. "Tante", "Großmutter") */
    relationLabel?: string;
    /** Falls verwandt: lebt im selben Haushalt? */
    livesInSameHousehold?: boolean;
  };
  periodStart: string;  // ISO date
  periodEnd: string;    // ISO date
  entries: SitterBillingEntry[];
  /** Required: legal confirmation written to confirmation_logs before generation. */
  confirmation: {
    fullName: string;
    confirmedAt: Date;
    logId: string;
  };
  /** Optional: PNG data-URL of the parent's stored signature — automatically embedded if present. */
  parentSignaturePng?: string | null;
  /** Optional: PNG data-URL of the sitter's stored signature — automatically embedded if present. */
  sitterSignaturePng?: string | null;
  /** Optional: render a large diagonal "VORSCHAU" watermark on every page. */
  watermark?: boolean;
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

  // Adress-Helpers (zentral in src/lib/addressFormat.ts → identisch zur UI-Vorschau)
  const norm = normWhitespace;

  const parentStreet = composeStreetLine(data.parent.street, data.parent.houseNumber, data.parent.address);
  const sitterStreet = composeStreetLine(data.sitter.street, data.sitter.houseNumber, data.sitter.address);
  const parentPlzCity = composePlzCity(data.parent.plz, data.parent.city);
  const sitterPlzCity = composePlzCity(data.sitter.plz, data.sitter.city);

  // Absender oben rechts
  setFont("normal", 9);
  doc.setTextColor(80);
  const senderLines = [
    norm(data.parent.name) || "—",
    parentStreet,
    parentPlzCity,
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
  doc.text(data.healthInsurance || "Alexander Radowski ", ml, y); y += 5;
  if (data.healthInsuranceAddress) {
    setFont("normal", 10);
    doc.setTextColor(40);
    const addrLines = data.healthInsuranceAddress
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      // Erste Zeile = Kassenname, oben schon gerendert → überspringen
      .filter((l) => l.toLowerCase() !== (data.healthInsurance || "").toLowerCase());
    addrLines.forEach((line) => {
      doc.text(line, ml, y);
      y += 4.5;
    });
    y += 1;
  }
  setFont("normal", 10);
  doc.setTextColor(80);
  doc.text("— Sachbearbeitung Verhinderungspflege /", ml, y); y += 4.5;
  doc.text("  Entlastungsbetrag —", ml, y); y += 4.5;
  if (data.healthInsuranceEmail) {
    doc.text(`E-Mail: ${data.healthInsuranceEmail}`, ml, y); y += 4.5;
  }
  y += 8;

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

  // Unterschrift Pflegeperson (Eltern) — automatisch aus Profil eingebettet, falls vorhanden.
  if (data.parentSignaturePng) {
    try {
      doc.addImage(data.parentSignaturePng, "PNG", ml, y - 16, 50, 16);
    } catch (err) {
      console.warn("[Billing PDF] parent signature embed failed", err);
    }
  }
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
  doc.text(data.healthInsurance || "Alexander Radowski ", ml, y); y += 5;
  if (data.healthInsuranceAddress) {
    setFont("normal", 9);
    doc.setTextColor(80);
    const addrLines = data.healthInsuranceAddress
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => l.toLowerCase() !== (data.healthInsurance || "").toLowerCase());
    addrLines.forEach((line) => {
      doc.text(line, ml, y);
      y += 4;
    });
  }
  y += 7;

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
  if (parentStreet || parentPlzCity) {
    doc.text(`Anschrift: ${composeAddressOneLine(parentStreet, parentPlzCity)}`, ml, y);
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
  if (data.sitter.birthDate) {
    doc.text(`Geburtsdatum: ${fmtDate(data.sitter.birthDate)}`, ml, y); y += 5;
  }
  if (sitterStreet || sitterPlzCity) {
    doc.text(`Anschrift: ${composeAddressOneLine(sitterStreet, sitterPlzCity)}`, ml, y);
    y += 5;
  }
  if (data.sitter.phone) {
    doc.text(`Telefon: ${data.sitter.phone}`, ml, y); y += 5;
  }
  if (data.sitter.email) {
    doc.text(`E-Mail: ${data.sitter.email}`, ml, y); y += 5;
  }
  if (data.sitter.taxId) {
    doc.text(`Steuer-ID: ${data.sitter.taxId}`, ml, y); y += 5;
  }
  doc.text(`Stundensatz: ${data.sitter.hourlyRate.toFixed(2).replace(".", ",")} €`, ml, y); y += 5;

  // Qualifikation der Ersatzpflegeperson — Pflicht für TK-Plausibilität (§ 39 SGB XI)
  if (data.sitter.qualificationLabel || data.sitter.qualificationDescription) {
    const qualText = [
      data.sitter.qualificationLabel ? `Qualifikation: ${data.sitter.qualificationLabel}` : null,
      data.sitter.qualificationDescription ? `Beschreibung: ${data.sitter.qualificationDescription}` : null,
    ].filter(Boolean).join(" — ");
    const qualLines = doc.splitTextToSize(qualText, cw);
    doc.text(qualLines, ml, y);
    y += qualLines.length * 5;
  }

  // Verwandtschaftsverhältnis — Pflichtangabe für die Pflegekasse
  const rel = data.sitterRelationship;
  let relText: string;
  if (!rel.isRelated) {
    relText = "Verhältnis: nicht verwandt und nicht im selben Haushalt lebend (erwerbsmäßig erbracht)";
  } else {
    const parts: string[] = [];
    parts.push(rel.relationLabel ? `verwandt (${rel.relationLabel})` : "verwandt");
    parts.push(rel.livesInSameHousehold ? "im selben Haushalt lebend" : "nicht im selben Haushalt lebend");
    relText = `Verhältnis: ${parts.join(", ")}`;
  }
  const relLines = doc.splitTextToSize(relText, cw);
  doc.text(relLines, ml, y);
  y += relLines.length * 5 + 3;

  // Stundensatz-Vereinbarung — kurzer Hinweis für die Kasse
  setFont("normal", 9);
  doc.setTextColor(80);
  const agreementLines = doc.splitTextToSize(
    "Der Stundensatz wurde über die Plattform inkludly vereinbart und beidseitig elektronisch bestätigt (siehe Bestätigungscode in der Fußzeile).",
    cw,
  );
  doc.text(agreementLines, ml, y);
  y += agreementLines.length * 4.5 + 2;
  setFont("normal", 10);
  doc.setTextColor(0);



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
      e.endsNextDay ? `${e.endTime} (+1 Tag)` : e.endTime,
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

  // Page break safety for signatures (~90mm needed: text + 2 sig images + labels)
  if (y > ph - 110) {
    doc.addPage();
    y = 25;
  }

  // Erklärung
  setFont("bold", 11);
  doc.setTextColor(0);
  doc.text("Erklärung", ml, y); y += 6;
  setFont("normal", 9);
  doc.setTextColor(60);
  const erklaerungLines = doc.splitTextToSize(
    "Pflegeperson und Ersatzpflegeperson bestätigen die ordnungsgemäße Erbringung der oben aufgeführten Leistungen. Dieses Dokument wurde elektronisch autorisiert — Details zur Autorisierung sind im Fußzeilen-Block jeder Seite aufgeführt.",
    cw,
  );
  doc.text(erklaerungLines, ml, y);
  y += erklaerungLines.length * 4.5 + 10;

  // Zwei Unterschriften nebeneinander (links Pflegeperson, rechts Ersatzpflegeperson).
  // Bilder werden automatisch eingebettet, falls hinterlegt.
  const sigW = 55;
  const sigH = 18;
  const sigBaseY = y + sigH;
  const colLeftX = ml;
  const colRightX = ml + cw / 2 + 5;

  if (data.parentSignaturePng) {
    try {
      doc.addImage(data.parentSignaturePng, "PNG", colLeftX, y, sigW, sigH);
    } catch (err) {
      console.warn("[Billing PDF] parent signature embed failed", err);
    }
  }
  if (data.sitterSignaturePng) {
    try {
      doc.addImage(data.sitterSignaturePng, "PNG", colRightX, y, sigW, sigH);
    } catch (err) {
      console.warn("[Billing PDF] sitter signature embed failed", err);
    }
  }

  // Unterschriftslinien
  doc.setDrawColor(0);
  doc.setLineWidth(0.3);
  doc.line(colLeftX, sigBaseY + 1, colLeftX + sigW, sigBaseY + 1);
  doc.line(colRightX, sigBaseY + 1, colRightX + sigW, sigBaseY + 1);

  // Labels
  setFont("normal", 8);
  doc.setTextColor(100);
  doc.text("Pflegeperson", colLeftX, sigBaseY + 5);
  doc.text("Ersatzpflegeperson", colRightX, sigBaseY + 5);
  setFont("normal", 9);
  doc.setTextColor(0);
  doc.text(data.parent.name || "—", colLeftX, sigBaseY + 9);
  doc.text(data.sitter.name || "—", colRightX, sigBaseY + 9);

  // Confirmation footer (every page) — replaces previous brand footer + handwritten signatures
  drawConfirmationFooter(doc, {
    fullName: data.confirmation.fullName || data.parent.name,
    confirmedAt: data.confirmation.confirmedAt,
    logId: data.confirmation.logId,
  });

  // Watermark (every page) — only for non-final preview
  if (data.watermark) {
    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.saveGraphicsState();
      // jsPDF GState for transparency
      // @ts-expect-error GState exists at runtime
      doc.setGState(new doc.GState({ opacity: 0.18 }));
      doc.setTextColor(220, 38, 38); // red-600
      doc.setFont("helvetica", "bold");
      doc.setFontSize(110);
      doc.text("VORSCHAU", pw / 2, ph / 2, {
        align: "center",
        baseline: "middle",
        angle: 35,
      });
      // Subline
      doc.setFontSize(18);
      doc.text("nicht zur Einreichung", pw / 2, ph / 2 + 30, {
        align: "center",
        baseline: "middle",
        angle: 35,
      });
      doc.restoreGraphicsState();
    }
  } else {
    // Final document — add the green "EINGEREICHT" certification stamp
    drawSubmissionStamp(doc, {
      fullName: data.confirmation.fullName || data.parent.name,
      confirmedAt: data.confirmation.confirmedAt,
      logId: data.confirmation.logId,
    });
  }

  const safeName = (data.sitter.name || "Sitter").replace(/[^a-zA-Z0-9_-]/g, "_");
  const prefix = data.watermark ? "VORSCHAU_" : "";
  const filename = `${prefix}Leistungsnachweis_${safeName}_${data.periodStart}_${data.periodEnd}.pdf`;
  const blob = doc.output("blob");
  return { blob, filename };
}
