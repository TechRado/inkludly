const TRIGGER_TEXT: Record<string, string> = {
  INKLUDLY_BOOKING_END_NOT_REACHED: "Abschluss ist erst nach Terminende möglich",
  INKLUDLY_SIGNATURE_MISSING: "Abschluss braucht die Unterschrift der Fachkraft",
  INKLUDLY_BOOKING_START_NOT_REACHED: "Nicht erschienen ist erst nach Terminbeginn möglich",
  INKLUDLY_REVIEW_NEEDS_FAMILY: "Bewertung ist erst möglich, wenn die Familie den Abschluss bestätigt hat",
  INKLUDLY_COMPLETION_NOT_CONFIRMED: "Der Abschluss lässt sich jetzt nicht bestätigen",
};

/** Verständliche Sätze aus den Buchungs-Triggern. Technische Datenbanktexte bleiben draußen. */
const READABLE_TRIGGER_TEXT = [
  "Gesperrte Konten koennen keine Buchungen anlegen oder aendern",
  "Buchungen koennen nur fuer das eigene Elternkonto angelegt werden",
  "Buchungen koennen nur mit Status pending angelegt werden",
  "Eine Buchung beim eigenen Sitterprofil ist nicht erlaubt",
  "Preis- und Nachweisfelder koennen beim Anlegen nicht gesetzt werden",
  "Keine Berechtigung fuer diese Buchung",
  "parent_id und sitter_profile_id sind unveraenderlich",
  "Terminangaben einer Buchung sind unveraenderlich",
  "Eltern duerfen Fachkraft-Felder nicht aendern",
  "Fachkraefte duerfen Eltern-Felder nicht aendern",
  "parent_started_at ist bereits gesetzt",
  "sitter_started_at ist bereits gesetzt",
  "parent_ended_at ist bereits gesetzt",
  "sitter_ended_at ist bereits gesetzt",
  "actual_start ist bereits gesetzt",
  "actual_end ist bereits gesetzt",
  "Unterschrift ist bereits gesetzt",
  "Dieser Statuswechsel ist fuer Eltern nicht erlaubt",
  "Einsatz kann erst starten, wenn beide Seiten gestartet haben",
  "Einsatz kann erst abgeschlossen werden, wenn beide Seiten beendet haben",
  "Dieser Statuswechsel ist fuer Fachkraefte nicht erlaubt",
  "actual_start darf nur beim Start des Einsatzes gesetzt werden",
  "actual_end darf nur beim Beenden des Einsatzes gesetzt werden",
  "parent_started_at darf nur bei einem bestaetigten Termin gesetzt werden",
  "sitter_started_at darf nur bei einem bestaetigten Termin gesetzt werden",
  "parent_ended_at darf nur bei einem laufenden Einsatz gesetzt werden",
  "sitter_ended_at darf nur bei einem laufenden Einsatz gesetzt werden",
  "Dieser Einsatz wurde bereits bestaetigt",
  "Zeiten koennen nur bei einem laufenden oder abgeschlossenen Einsatz bestaetigt werden",
  "Unterschrift kann in diesem Status nicht gesetzt werden",
  "Antwortnotiz kann nur bei einer offenen Anfrage gesetzt werden",
  "Abrechnungsart kann nur von Eltern gesetzt werden",
  "Bewertungen koennen nur fuer das eigene Elternkonto angelegt werden",
  "Bewertungen duerfen nur von den Eltern geaendert werden",
  "Der Bezug einer Bewertung ist unveraenderlich",
];

/** Eigene Codes werden übersetzt. Bekannte deutsche Trigger-Sätze gehen durch. Der Rest bleibt allgemein. */
export function bookingWriteError(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? "";
  for (const [code, text] of Object.entries(TRIGGER_TEXT)) {
    if (message.includes(code)) return text;
  }
  for (const sentence of READABLE_TRIGGER_TEXT) {
    if (message.includes(sentence)) return sentence;
  }
  return "Das hat nicht geklappt. Bitte später erneut versuchen.";
}
