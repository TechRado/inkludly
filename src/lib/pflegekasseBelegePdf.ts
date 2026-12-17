/**
 * PDF-Erzeugung für Stundennachweis und Quittung (Issue #108).
 * Läuft nur im Browser. Kein Upload, kein Server, keine Speicherung.
 * Felder für Anschrift und Unterschrift bleiben leer zum Ausfüllen von Hand.
 */
import { jsPDF } from "jspdf";
import { BELEGE_PDF_FUSSZEILE } from "@/content/pflegekasseBelege";
import {
  berechneSumme,
  formatDatum,
  formatEuro,
  formatKilometer,
  formatStunden,
  type BelegEinsatz,
  type BelegSumme,
} from "@/lib/pflegekasseBelege";

export interface BelegDaten {
  einsaetze: BelegEinsatz[];
  kilometerSatz: number;
  sitterName: string;
  elternName: string;
  betreutePerson: string;
  /** Freitext der Eltern. Erscheint nur, wenn sie selbst etwas eintragen. */
  bemerkung: string;
}

const LINKS = 20;
const RECHTS = 190;
const BREITE = RECHTS - LINKS;
const SEITENENDE = 270;

function zeitraum(summe: BelegSumme): string {
  const daten = summe.einsaetze
    .map((e) => e.datum)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  if (daten.length === 0) return "";
  const erstes = formatDatum(daten[0]);
  const letztes = formatDatum(daten[daten.length - 1]);
  return erstes === letztes ? erstes : `${erstes} bis ${letztes}`;
}

function wertOderLinie(wert: string): string {
  return wert.trim() ? wert.trim() : "______________________________";
}

function fusszeile(doc: jsPDF) {
  const seiten = doc.getNumberOfPages();
  for (let i = 1; i <= seiten; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(110);
    doc.text(doc.splitTextToSize(BELEGE_PDF_FUSSZEILE, BREITE), LINKS, 285);
    doc.setTextColor(0);
  }
}

function neueSeiteWennNoetig(doc: jsPDF, y: number, bedarf: number): number {
  if (y + bedarf > SEITENENDE) {
    doc.addPage();
    return 20;
  }
  return y;
}

function kopf(doc: jsPDF, titel: string, daten: BelegDaten, summe: BelegSumme): number {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(titel, LINKS, 22);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  let y = 32;
  const zeilen: [string, string][] = [
    ["Betreuungsperson", wertOderLinie(daten.sitterName)],
    ["Eltern / Auftraggeber", wertOderLinie(daten.elternName)],
    ["Betreute Person", wertOderLinie(daten.betreutePerson)],
    ["Zeitraum", wertOderLinie(zeitraum(summe))],
  ];
  for (const [label, wert] of zeilen) {
    doc.text(`${label}:`, LINKS, y);
    doc.text(wert, LINKS + 45, y);
    y += 6;
  }
  return y + 4;
}

function unterschriften(doc: jsPDF, y: number): number {
  y = neueSeiteWennNoetig(doc, y, 70);
  doc.setFontSize(10);
  const block = (titel: string, x: number) => {
    doc.setFont("helvetica", "bold");
    doc.text(titel, x, y);
    doc.setFont("helvetica", "normal");
    doc.text("Anschrift:", x, y + 8);
    doc.line(x, y + 16, x + 80, y + 16);
    doc.line(x, y + 24, x + 80, y + 24);
    doc.line(x, y + 40, x + 80, y + 40);
    doc.setFontSize(8);
    doc.text("Ort, Datum, Unterschrift", x, y + 44);
    doc.setFontSize(10);
  };
  block("Betreuungsperson", LINKS);
  block("Eltern", LINKS + 90);
  return y + 50;
}

function bemerkung(doc: jsPDF, y: number, text: string): number {
  if (!text.trim()) return y;
  const zeilen = doc.splitTextToSize(text.trim(), BREITE) as string[];
  y = neueSeiteWennNoetig(doc, y, 8 + zeilen.length * 5);
  doc.setFont("helvetica", "bold");
  doc.text("Bemerkung", LINKS, y);
  doc.setFont("helvetica", "normal");
  doc.text(zeilen, LINKS, y + 6);
  return y + 10 + zeilen.length * 5;
}

export function erstelleStundennachweis(daten: BelegDaten): jsPDF {
  const summe = berechneSumme(daten.einsaetze, daten.kilometerSatz);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = kopf(doc, "Stundennachweis", daten, summe);

  const spalten = [
    { titel: "Datum", x: LINKS },
    { titel: "von", x: LINKS + 26 },
    { titel: "bis", x: LINKS + 42 },
    { titel: "Stunden", x: LINKS + 58 },
    { titel: "Satz/h", x: LINKS + 78 },
    { titel: "km", x: LINKS + 104 },
    { titel: "Betrag", x: LINKS + 122 },
  ];
  doc.setFont("helvetica", "bold");
  spalten.forEach((s) => doc.text(s.titel, s.x, y));
  doc.line(LINKS, y + 2, RECHTS, y + 2);
  doc.setFont("helvetica", "normal");
  y += 8;

  for (const e of summe.einsaetze) {
    y = neueSeiteWennNoetig(doc, y, 8);
    const werte = [
      formatDatum(e.datum) || "________",
      e.von,
      e.minuten > 0 && e.bis <= e.von ? `${e.bis} (+1)` : e.bis,
      formatStunden(e.stunden),
      formatEuro(e.stundensatz),
      e.kilometer && e.kilometer > 0 ? formatKilometer(e.kilometer) : "-",
      formatEuro(e.betrag),
    ];
    werte.forEach((w, i) => doc.text(w, spalten[i].x, y));
    y += 6;
  }

  y = neueSeiteWennNoetig(doc, y, 30);
  doc.line(LINKS, y - 2, RECHTS, y - 2);
  y += 4;
  doc.text(`Stunden gesamt: ${formatStunden(summe.stunden)}`, LINKS, y);
  y += 6;
  // Ohne Kilometersatz keine Zeile "0,00 EUR je km". Das Formular verlangt den Satz ohnehin.
  if (summe.kilometer > 0 && daten.kilometerSatz > 0) {
    doc.text(
      `Kilometer gesamt: ${formatKilometer(summe.kilometer)} km zu ${formatEuro(daten.kilometerSatz)} je km = ${formatEuro(summe.betragKilometer)}`,
      LINKS,
      y,
    );
    y += 6;
  }
  doc.setFont("helvetica", "bold");
  doc.text(`Summe: ${formatEuro(summe.summe)}`, LINKS, y);
  doc.setFont("helvetica", "normal");
  y += 6;
  doc.setFontSize(8);
  doc.text("(+1) = Einsatz endet am Folgetag.", LINKS, y);
  doc.setFontSize(10);
  y += 10;

  y = bemerkung(doc, y, daten.bemerkung);
  unterschriften(doc, y);
  fusszeile(doc);
  return doc;
}

export function erstelleQuittung(daten: BelegDaten): jsPDF {
  const summe = berechneSumme(daten.einsaetze, daten.kilometerSatz);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = kopf(doc, "Quittung", daten, summe);

  const satz = `Hiermit bestätige ich, ${wertOderLinie(daten.sitterName)}, für die Betreuung von ${wertOderLinie(
    daten.betreutePerson,
  )} im Zeitraum ${wertOderLinie(zeitraum(summe))} den Betrag von ${formatEuro(summe.summe)} von ${wertOderLinie(
    daten.elternName,
  )} erhalten zu haben.`;
  const zeilen = doc.splitTextToSize(satz, BREITE) as string[];
  doc.text(zeilen, LINKS, y);
  y += zeilen.length * 5 + 6;

  doc.text(
    `Betreuung: ${summe.einsaetze.length} Einsatz/Einsätze, ${formatStunden(summe.stunden)} Stunden = ${formatEuro(
      summe.betragStunden,
    )}`,
    LINKS,
    y,
  );
  y += 6;
  if (summe.kilometer > 0 && daten.kilometerSatz > 0) {
    doc.text(
      `Fahrtkosten: ${formatKilometer(summe.kilometer)} km zu ${formatEuro(daten.kilometerSatz)} je km = ${formatEuro(summe.betragKilometer)}`,
      LINKS,
      y,
    );
    y += 6;
  }
  doc.setFont("helvetica", "bold");
  doc.text(`Gesamtbetrag: ${formatEuro(summe.summe)}`, LINKS, y);
  doc.setFont("helvetica", "normal");
  y += 8;
  doc.text("Gezahlt am: ______________   bar / Überweisung (Zutreffendes ankreuzen)", LINKS, y);
  y += 6;
  doc.text("Die Einzelzeiten stehen im Stundennachweis.", LINKS, y);
  y += 10;

  y = bemerkung(doc, y, daten.bemerkung);
  unterschriften(doc, y);
  fusszeile(doc);
  return doc;
}

/** Dateiname ohne Namen von Personen, damit nichts davon in Download-Listen landet. */
export function dateiname(art: "stundennachweis" | "quittung", einsaetze: BelegEinsatz[]): string {
  const daten = einsaetze.map((e) => e.datum).filter(Boolean).sort();
  const monat = daten[0]?.slice(0, 7) ?? "ohne-datum";
  return `inkludly-${art}-${monat}.pdf`;
}

/** Speichert das PDF nur lokal (Download im Browser). */
export function pdfHerunterladen(doc: jsPDF, name: string): void {
  doc.save(name);
}
