import { describe, expect, it } from "vitest";
import {
  berechneEinsatz,
  berechneSumme,
  dauerInMinuten,
  einsatzAusBuchung,
  einsatzIstVollstaendig,
  formatEuro,
} from "./pflegekasseBelege";
import { dateiname, erstelleQuittung, erstelleStundennachweis } from "./pflegekasseBelegePdf";

describe("Dauer", () => {
  it("rechnet normale Einsätze", () => {
    expect(dauerInMinuten("14:00", "17:30")).toBe(210);
    expect(dauerInMinuten("14:00:00", "16:00:00")).toBe(120);
  });

  it("rechnet Einsätze über Mitternacht", () => {
    expect(dauerInMinuten("20:00", "02:00")).toBe(360);
    expect(dauerInMinuten("23:30", "00:15")).toBe(45);
  });

  it("gleiche Uhrzeit heißt 24 Stunden", () => {
    expect(dauerInMinuten("08:00", "08:00")).toBe(24 * 60);
  });

  it("ungültige Zeiten ergeben 0", () => {
    expect(dauerInMinuten("", "10:00")).toBe(0);
    expect(dauerInMinuten("25:00", "10:00")).toBe(0);
  });
});

describe("Summe = Stunden mal Satz plus Kilometer", () => {
  it("ein Einsatz ohne Kilometer", () => {
    const e = berechneEinsatz({ datum: "2026-12-10", von: "14:00", bis: "17:30", stundensatz: 15 }, 0.3);
    expect(e.stunden).toBe(3.5);
    expect(e.betrag).toBe(52.5);
  });

  it("über Mitternacht mit Kilometern", () => {
    const e = berechneEinsatz(
      { datum: "2026-12-10", von: "20:00", bis: "01:00", stundensatz: 14, kilometer: 12 },
      0.3,
    );
    expect(e.stunden).toBe(5);
    expect(e.betragStunden).toBe(70);
    expect(e.betragKilometer).toBe(3.6);
    expect(e.betrag).toBe(73.6);
  });

  it("mehrere Einsätze eines Monats", () => {
    const s = berechneSumme(
      [
        { datum: "2026-12-03", von: "15:00", bis: "18:00", stundensatz: 15, kilometer: 10 },
        { datum: "2026-12-10", von: "22:00", bis: "00:30", stundensatz: 15 },
        { datum: "2026-12-17", von: "09:15", bis: "10:35", stundensatz: 13.5, kilometer: 4 },
      ],
      0.25,
    );
    // 3 h * 15 = 45; 2,5 h * 15 = 37,5; 80 min * 13,5 = 18; km 14 * 0,25 = 3,5
    expect(s.stunden).toBeCloseTo(3 + 2.5 + 80 / 60);
    expect(s.betragStunden).toBe(100.5);
    expect(s.kilometer).toBe(14);
    expect(s.betragKilometer).toBe(3.5);
    expect(s.summe).toBe(104);
  });

  it("rundet auf Cent", () => {
    const e = berechneEinsatz({ datum: "2026-12-10", von: "10:00", bis: "10:20", stundensatz: 14.99 }, 0);
    expect(e.betrag).toBe(5);
  });

  it("negative Werte zählen nicht", () => {
    const e = berechneEinsatz({ datum: "2026-12-10", von: "10:00", bis: "11:00", stundensatz: -5, kilometer: -3 }, 1);
    expect(e.betrag).toBe(0);
  });

  it("formatiert Euro deutsch", () => {
    expect(formatEuro(1234.5)).toMatch(/^1\.234,50 EUR$/);
  });
});

describe("Vorbelegung aus der Buchung", () => {
  it("nimmt geplante Zeiten und Satz, Datum bleibt leer", () => {
    const e = einsatzAusBuchung({ start_time: "14:00:00", end_time: "17:00:00", hourly_rate_at_booking: 15 });
    expect(e).toEqual({ datum: "", von: "14:00", bis: "17:00", stundensatz: 15, kilometer: null });
    expect(einsatzIstVollstaendig(e)).toBe(false);
  });

  it("nimmt echte Start- und Endzeit, wenn vorhanden", () => {
    const start = new Date(2026, 11, 5, 19, 45).toISOString();
    const ende = new Date(2026, 11, 6, 0, 30).toISOString();
    const e = einsatzAusBuchung({
      start_time: "20:00:00",
      end_time: "00:00:00",
      hourly_rate_at_booking: null,
      actual_start: start,
      actual_end: ende,
    });
    expect(e.datum).toBe("2026-12-05");
    expect(e.von).toBe("19:45");
    expect(e.bis).toBe("00:30");
    expect(e.stundensatz).toBe(0);
  });
});

describe("PDFs", () => {
  const daten = {
    einsaetze: [
      { datum: "2026-12-03", von: "15:00", bis: "18:00", stundensatz: 15, kilometer: 10 },
      { datum: "2026-12-10", von: "22:00", bis: "00:30", stundensatz: 15 },
    ],
    kilometerSatz: 0.3,
    sitterName: "Mia Beispiel",
    elternName: "",
    betreutePerson: "Ben",
    bemerkung: "",
  };

  it("Stundennachweis enthält Titel, Einsätze und Summe", () => {
    const text = erstelleStundennachweis(daten).output();
    expect(text.startsWith("%PDF")).toBe(true);
    expect(text).toContain("Stundennachweis");
    expect(text).toContain("03.12.2026");
    // jsPDF maskiert Klammern im PDF-Text
    expect(text).toContain("00:30 \\(+1\\)");
    expect(text).toContain("Summe: 85,50 EUR");
    expect(text).toContain("Ort, Datum, Unterschrift");
    expect(text).toContain("Anschrift:");
  });

  it("Quittung enthält Betrag und Leerfelder", () => {
    const text = erstelleQuittung(daten).output();
    expect(text).toContain("Quittung");
    expect(text).toContain("Gesamtbetrag: 85,50 EUR");
    expect(text).toContain("______________________________");
    expect(text).toContain("inkludly vermittelt nur");
  });

  it("Bemerkung erscheint nur, wenn Eltern etwas eintragen", () => {
    expect(erstelleStundennachweis(daten).output()).not.toContain("Bemerkung");
    expect(erstelleStundennachweis({ ...daten, bemerkung: "Mit Fahrt zur Therapie" }).output()).toContain(
      "Mit Fahrt zur Therapie",
    );
  });

  it("Dateiname enthält nur Art und Monat", () => {
    expect(dateiname("quittung", daten.einsaetze)).toBe("inkludly-quittung-2026-12.pdf");
    expect(dateiname("stundennachweis", [{ ...daten.einsaetze[0], datum: "" }])).toBe(
      "inkludly-stundennachweis-ohne-datum.pdf",
    );
  });
});
