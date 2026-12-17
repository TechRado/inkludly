/**
 * Belege für die Pflegekasse (Issue #108).
 *
 * Reine Rechenlogik. Alles läuft im Browser. Nichts davon wird an den Server
 * geschickt oder gespeichert. inkludly vermittelt nur, es gibt keinen
 * Geldfluss über inkludly (siehe PR #11).
 */

export interface BelegEinsatz {
  /** Datum im Format JJJJ-MM-TT */
  datum: string;
  /** Uhrzeit von, Format HH:MM */
  von: string;
  /** Uhrzeit bis, Format HH:MM. Liegt "bis" vor "von", endet der Einsatz am Folgetag. Gleich "von" ist unvollständig. */
  bis: string;
  /** Vereinbarter Stundensatz in Euro */
  stundensatz: number;
  /** Gefahrene Kilometer, wahlweise */
  kilometer?: number | null;
}

export interface BelegEinsatzBerechnet extends BelegEinsatz {
  minuten: number;
  stunden: number;
  betragStunden: number;
  betragKilometer: number;
  betrag: number;
}

export interface BelegSumme {
  einsaetze: BelegEinsatzBerechnet[];
  minuten: number;
  stunden: number;
  betragStunden: number;
  kilometer: number;
  betragKilometer: number;
  summe: number;
}

const ZEIT_RE = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

/** "HH:MM" oder "HH:MM:SS" in Minuten seit Mitternacht. Ungültig: null. */
export function zeitInMinuten(zeit: string): number | null {
  const m = ZEIT_RE.exec(zeit.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Dauer in Minuten. Ist "bis" kleiner als "von", läuft der Einsatz
 * über Mitternacht (z. B. 20:00 bis 02:00 = 6 Stunden).
 * Gleiche Uhrzeit ergibt 0: das ist fast immer ein Tippfehler, keine 24 Stunden.
 */
export function dauerInMinuten(von: string, bis: string): number {
  const a = zeitInMinuten(von);
  const b = zeitInMinuten(bis);
  if (a === null || b === null || a === b) return 0;
  const diff = b - a;
  return diff > 0 ? diff : diff + 24 * 60;
}

/** Sind "von" und "bis" gültig und gleich? Dann zeigt das Formular einen Hinweis. */
export function gleicheUhrzeit(von: string, bis: string): boolean {
  const a = zeitInMinuten(von);
  return a !== null && a === zeitInMinuten(bis);
}

/** Kaufmännisch auf Cent runden. */
export function aufCent(betrag: number): number {
  return Math.round((betrag + Number.EPSILON) * 100) / 100;
}

function zahl(wert: number | null | undefined): number {
  return typeof wert === "number" && Number.isFinite(wert) && wert > 0 ? wert : 0;
}

export function berechneEinsatz(einsatz: BelegEinsatz, kilometerSatz: number): BelegEinsatzBerechnet {
  const minuten = dauerInMinuten(einsatz.von, einsatz.bis);
  const stunden = minuten / 60;
  const betragStunden = aufCent(stunden * zahl(einsatz.stundensatz));
  const betragKilometer = aufCent(zahl(einsatz.kilometer) * zahl(kilometerSatz));
  return {
    ...einsatz,
    minuten,
    stunden,
    betragStunden,
    betragKilometer,
    betrag: aufCent(betragStunden + betragKilometer),
  };
}

/** Summe = Stunden mal Satz plus Kilometer mal Kilometersatz, über alle Einsätze. */
export function berechneSumme(einsaetze: BelegEinsatz[], kilometerSatz: number): BelegSumme {
  const berechnet = einsaetze.map((e) => berechneEinsatz(e, kilometerSatz));
  const minuten = berechnet.reduce((s, e) => s + e.minuten, 0);
  const betragStunden = aufCent(berechnet.reduce((s, e) => s + e.betragStunden, 0));
  const betragKilometer = aufCent(berechnet.reduce((s, e) => s + e.betragKilometer, 0));
  return {
    einsaetze: berechnet,
    minuten,
    stunden: minuten / 60,
    betragStunden,
    kilometer: aufCent(berechnet.reduce((s, e) => s + zahl(e.kilometer), 0)),
    betragKilometer,
    summe: aufCent(betragStunden + betragKilometer),
  };
}

/** Euro-Betrag deutsch formatiert, mit "EUR" statt Zeichen (sicher in der PDF-Standardschrift). */
export function formatEuro(betrag: number): string {
  return `${betrag.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR`;
}

/** Stunden deutsch formatiert, zwei Nachkommastellen. */
export function formatStunden(stunden: number): string {
  return stunden.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** JJJJ-MM-TT als TT.MM.JJJJ. Leer bleibt leer. */
export function formatDatum(datum: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : datum;
}

/** Kilometer deutsch formatiert, auf höchstens zwei Nachkommastellen gerundet. */
export function formatKilometer(km: number): string {
  return aufCent(km).toLocaleString("de-DE", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Ein Einsatz ist vollständig, wenn Datum, Zeiten (von ungleich bis) und Satz stimmen. */
export function einsatzIstVollstaendig(e: BelegEinsatz): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(e.datum) &&
    zeitInMinuten(e.von) !== null &&
    zeitInMinuten(e.bis) !== null &&
    !gleicheUhrzeit(e.von, e.bis) &&
    zahl(e.stundensatz) > 0
  );
}

/** Sind Kilometer eingetragen, braucht es einen Kilometersatz. Sonst stünde "0,00 EUR je km" im Beleg. */
export function kilometerSatzFehlt(einsaetze: BelegEinsatz[], kilometerSatz: number): boolean {
  return einsaetze.some((e) => zahl(e.kilometer) > 0) && zahl(kilometerSatz) === 0;
}

/** Alles da für den Download: jeder Einsatz vollständig, und bei Kilometern ein Kilometersatz. */
export function belegIstVollstaendig(einsaetze: BelegEinsatz[], kilometerSatz: number): boolean {
  return (
    einsaetze.length > 0 &&
    einsaetze.every(einsatzIstVollstaendig) &&
    !kilometerSatzFehlt(einsaetze, kilometerSatz)
  );
}

/** Lokales Datum (JJJJ-MM-TT) und Uhrzeit (HH:MM) aus einem ISO-Zeitstempel. */
function lokal(iso: string): { datum: string; zeit: string } | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = (n: number) => String(n).padStart(2, "0");
  return {
    datum: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`,
    zeit: `${p(d.getHours())}:${p(d.getMinutes())}`,
  };
}

export interface BuchungFuerBeleg {
  start_time: string;
  end_time: string;
  hourly_rate_at_booking: number | null;
  actual_start?: string | null;
  actual_end?: string | null;
}

/**
 * Vorbelegung aus der Buchung. Gibt es echte Start- und Endzeiten, nehmen wir
 * die. Sonst die geplanten Zeiten. Das Datum bleibt leer, wenn die Buchung
 * kein echtes Datum hat. Eltern prüfen und ändern alles im Formular.
 */
export function einsatzAusBuchung(b: BuchungFuerBeleg): BelegEinsatz {
  const start = b.actual_start ? lokal(b.actual_start) : null;
  const ende = b.actual_end ? lokal(b.actual_end) : null;
  return {
    datum: start?.datum ?? "",
    von: start?.zeit ?? b.start_time.slice(0, 5),
    bis: ende?.zeit ?? b.end_time.slice(0, 5),
    stundensatz: b.hourly_rate_at_booking ?? 0,
    kilometer: null,
  };
}
