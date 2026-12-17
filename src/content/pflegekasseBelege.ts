/**
 * Texte für "Belege für die Pflegekasse" (Issue #108).
 * Eltern werden mit "ihr/euch" angesprochen. Keine Beträge, keine Fristen.
 * Keine Kassen-Formulare nachbauen, keinen Antrag ausfüllen (RDG).
 */

export const BELEGE_KNOPF = "Belege für die Pflegekasse";

export const BELEGE_EINLEITUNG =
  "Hier erstellt ihr einen Stundennachweis und eine Quittung als PDF. Alles bleibt auf eurem Gerät. inkludly speichert nichts davon.";

export const BELEGE_HINWEIS_UNVERBINDLICH =
  "Unverbindliche Orientierung, keine Rechtsberatung. Fragt im Zweifel eure Pflegekasse.";

export const BELEGE_CHECKLISTE_TITEL = "Was die Pflegekasse meist sehen will";

/**
 * Bewusst vorsichtig formuliert. Was eine Kasse genau verlangt, ist je Kasse
 * verschieden.
 * TODO(verify): Liste mit 2 bis 3 Pflegekassen in NRW abgleichen, bevor sie
 * als Standard gilt. Ob Einsätze über inkludly bei der Nachbarschaftshilfe
 * anerkannt werden, klärt die Anwältin (Termin 20.01.).
 */
export const BELEGE_CHECKLISTE: readonly string[] = [
  "Einen Antrag auf Erstattung, zum Beispiel für den Entlastungsbetrag oder die Verhinderungspflege. Das Formular bekommt ihr bei eurer Pflegekasse.",
  "Eine Quittung, von der Betreuungsperson unterschrieben.",
  "Einen Stundennachweis mit Datum und Uhrzeit der Einsätze.",
  "Je nach Kasse einen Nachweis, dass die Betreuungsperson anerkannt ist. Fragt eure Kasse, was sie dafür braucht.",
];

export const BELEGE_PDF_FUSSZEILE =
  "Erstellt mit inkludly. inkludly vermittelt nur und ist nicht Arbeitgeber. Kein Formular der Pflegekasse. Unverbindliche Vorlage, keine Rechtsberatung.";
