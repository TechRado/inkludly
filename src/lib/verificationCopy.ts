/** Finale Texte. Design, 16.12.2026. */
export const FUEHRUNGSZEUGNIS_HEADING = "Erweitertes Führungszeugnis";
export const FUEHRUNGSZEUGNIS_HINT =
  "Wir sehen dein erweitertes Führungszeugnis einmal ein und löschen die Datei danach sofort. Gespeichert bleibt nur der Vermerk, dass es eingesehen wurde. Sehen wir es nicht innerhalb von 7 Tagen ein, löschen wir die Datei automatisch.";
export const FUEHRUNGSZEUGNIS_UPLOAD = "Führungszeugnis zur Einsicht hochladen";
export const FUEHRUNGSZEUGNIS_STATUS_NONE = "Noch nicht eingereicht";
export const FUEHRUNGSZEUGNIS_STATUS_WAITING = "Wartet auf Einsicht durch inkludly";
export const FUEHRUNGSZEUGNIS_ADMIN_BUTTON = "Eingesehen";
export const FUEHRUNGSZEUGNIS_ADMIN_ARIA =
  "Führungszeugnis als eingesehen markieren und Datei löschen";
export const FUEHRUNGSZEUGNIS_DIALOG_TITLE = "Als eingesehen markieren?";
export const FUEHRUNGSZEUGNIS_DIALOG_BODY =
  "Die Datei wird danach endgültig gelöscht. Gespeichert bleibt nur der Vermerk ‚eingesehen‘.";
export const FUEHRUNGSZEUGNIS_ISSUE_HINT =
  "Bitte nur annehmen, wenn das Ausstellungsdatum höchstens 3 Monate zurückliegt.";
export const FUEHRUNGSZEUGNIS_CONFIRM = "Eingesehen, Datei löschen";
export const FUEHRUNGSZEUGNIS_CANCEL = "Abbrechen";
export const FUEHRUNGSZEUGNIS_TOAST_DELETED = "Vermerkt. Die Datei wurde gelöscht.";
export const MANUAL_REVIEW_LABEL = "Wartet auf Einsicht durch inkludly";
export const UPLOAD_AI_FAILED_LABEL = "KI-Vorschlag fehlgeschlagen";

export function fuehrungszeugnisPublicBadgeLabel(viewedOn: string | null | undefined): string {
  const match = typeof viewedOn === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(viewedOn) : null;
  if (!match) return "Führungszeugnis eingesehen";
  return `Führungszeugnis eingesehen am ${match[3]}.${match[2]}.${match[1]}`;
}

export function fuehrungszeugnisSitterStatusLabel(viewedOn: string | null | undefined): string {
  const match = typeof viewedOn === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(viewedOn) : null;
  if (!match) return "Von inkludly eingesehen";
  return `Von inkludly eingesehen am ${match[3]}.${match[2]}.${match[1]}`;
}

/** @deprecated Use fuehrungszeugnisSitterStatusLabel or fuehrungszeugnisPublicBadgeLabel. */
export function fuehrungszeugnisSeenOnLabel(viewedOn: string | null | undefined): string {
  return fuehrungszeugnisSitterStatusLabel(viewedOn);
}


/*
 * Sichtbare Texte zu Sitter-Nachweisen und Referenzen (#66).
 * Regel: inkludly sieht Nachweise nur ein. Nie "geprüft" oder "verifiziert"
 * für Sitter, Referenzen oder Nachweise schreiben.
 */
function formatGermanDate(value: string | null | undefined): string | null {
  const match = typeof value === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
  return match ? `${match[3]}.${match[2]}.${match[1]}` : null;
}

export const REFERENCE_SEEN_LABEL = "Referenz eingesehen";

export function referenceSeenLabel(seenOn: string | null | undefined): string {
  const date = formatGermanDate(seenOn);
  return date ? `${REFERENCE_SEEN_LABEL} am ${date}` : REFERENCE_SEEN_LABEL;
}

export const DOCUMENT_STATUS_SEEN = "Eingesehen ✓";
export const DOCUMENT_STATUS_REJECTED = "Abgelehnt";
export const DOCUMENT_STATUS_PENDING = "Wartet auf Einsicht";

export function documentStatusLabel(status: string | null | undefined): string {
  if (status === "validated") return DOCUMENT_STATUS_SEEN;
  if (status === "rejected") return DOCUMENT_STATUS_REJECTED;
  return DOCUMENT_STATUS_PENDING;
}

export const CHECKLIST_DOCUMENT_SEEN = "Dokument eingesehen";
export const SITTER_STEP_SUBMIT_DOCUMENTS = "Nachweise zur Einsicht einreichen (macht dich 3× attraktiver)";
export const TRUST_SCORE_HINT = "Vertrauensscore aus eingesehenen Nachweisen + Erfahrung";

export const AI_SUGGESTION_RELEASE_HINT =
  "Das Ergebnis ist nur ein Vorschlag. Freigegeben wird das Profil erst, wenn das Team die Unterlagen eingesehen hat.";
export const AI_COMPETENCE_RELEASE_HINT =
  "Freigegeben wird erst, wenn das inkludly-Team die Unterlagen eingesehen hat.";
export const AI_NOT_YET_SEEN = "Noch nicht vom Team eingesehen.";
export const DOCUMENT_DELETE_HINT =
  "Das Dokument wird dauerhaft entfernt. Eltern sehen es nicht mehr und der KI-Vorschlag dazu geht verloren.";

/** Admin-Benutzerliste: Spalte und Badge für die Sitter-Freigabe. */
export const ADMIN_SITTER_RELEASE_COLUMN = "Führungszeugnis eingesehen";
export const ADMIN_SITTER_RELEASE_BADGE = "Eingesehen";

/*
 * Ausweis, Praxis- und Ausbildungsnachweis (#77). Wie beim Führungszeugnis:
 * einsehen, Vermerk, Datei löschen. Nie "geprüft" oder "verifiziert".
 */
export const NACHWEIS_KIND_LABELS = {
  ausweis: "Ausweis",
  praxis: "Praxisnachweis",
  ausbildung: "Ausbildungsnachweis",
} as const;

export const AUSWEIS_UPLOAD_LABEL = "Ausweis (Personalausweis oder Reisepass)";
export const PRAXIS_UPLOAD_LABEL = "Praxisnachweis (Arbeitszeugnis, Arbeitsvertrag, Bescheinigung des Trägers)";

/** Sitter-Ansicht, "du". */
export const NACHWEIS_SITTER_HINT =
  "Ausweis, Praxis- und Ausbildungsnachweise sehen wir einmal ein. Eltern sehen später nur: Bedarf, Jahre Praxis, Abschluss und \"eingesehen am\". Die Datei löschen wir danach, gespeichert bleibt nur der Vermerk. Liegt eine Datei 7 Tage unbearbeitet, löschen wir sie auch.";

export function nachweisSitterStatusLabel(
  sighting: { outcome: string; viewed_at: string | null; reason?: string | null } | null | undefined,
): string {
  if (!sighting) return DOCUMENT_STATUS_PENDING;
  const date = formatGermanDate(sighting.viewed_at);
  if (sighting.outcome === "nicht_ausreichend") {
    const reason = (sighting.reason ?? "").trim();
    return reason ? `Nicht ausreichend: ${reason}` : "Nicht ausreichend";
  }
  return date ? `Von inkludly eingesehen am ${date}` : "Von inkludly eingesehen";
}

/** Admin-Dialog. */
export const NACHWEIS_ADMIN_BUTTON = "Einsehen";
export const NACHWEIS_ADMIN_ARIA = "Nachweis einsehen, Vermerk setzen und Datei löschen";
export const NACHWEIS_DIALOG_TITLE = "Nachweis einsehen";
export const NACHWEIS_DIALOG_BODY =
  "Öffne die Datei, fülle die Felder aus und setze den Vermerk. Danach wird die Datei endgültig gelöscht. Eine KI gibt hier nichts frei.";
export const AUSWEIS_DATA_HINT =
  "Keine Ausweisnummer, kein Geburtsdatum und kein Bild notieren.";
export const AUSWEIS_NAME_QUESTION = "Stimmt der Name mit dem Profil überein?";
export const NACHWEIS_CONFIRM_SEEN = "Eingesehen, Datei löschen";
export const NACHWEIS_CONFIRM_INSUFFICIENT = "Nicht ausreichend, Datei löschen";
export const NACHWEIS_REASON_LABEL = "Grund (sieht der Sitter)";
export const NACHWEIS_OPEN_FILE = "Datei öffnen";

export const NACHWEIS_ERROR_TEXT: Record<string, string> = {
  viewed_on_required: "Bitte das Datum der Einsicht angeben.",
  viewed_in_future: "Eingesehen am darf nicht in der Zukunft liegen.",
  reason_required: "Bitte einen Grund angeben.",
  reason_too_long: "Der Grund ist zu lang (höchstens 500 Zeichen).",
  name_match_required: "Bitte angeben, ob der Name übereinstimmt.",
  taetigkeit_required: "Bitte die Tätigkeit wählen.",
  care_needs_required: "Bitte mindestens einen Bedarf wählen.",
  start_required: "Bitte angeben, seit wann (Monat und Jahr).",
  start_in_future: "Der Beginn darf nicht in der Zukunft liegen.",
  end_required: "Bitte das Ende angeben oder „laufend“ wählen.",
  end_before_start: "Das Ende liegt vor dem Beginn.",
  end_in_future: "Das Ende darf nicht in der Zukunft liegen.",
  nachweis_art_required: "Bitte die Art des Nachweises wählen.",
  abschluss_required: "Bitte den Abschluss wählen.",
  abschluss_status_required: "Bitte angeben, ob abgeschlossen oder laufend.",
};

/*
 * Haken (#79). Nur mit Ausweis, Führungszeugnis und Praxis eingesehen.
 * Eltern: "ihr/euch". Nie "geprüft" oder "verifiziert", auch nicht im
 * Aria-Label. Wortlaut der Erklärung aus #79, wörtlich. Steht auf der Liste
 * für den Anwaltstermin am 20.01.
 */
export const HAKEN_ERKLAERUNG =
  "Der Haken bedeutet: Wir haben den Ausweis, das erweiterte Führungszeugnis und einen Nachweis über Berufserfahrung gesehen. Die Dokumente haben wir danach gelöscht. Wir können Fälschungen nicht ausschließen und geben keine Garantie für die Person. Lernt euch vor dem ersten Einsatz immer persönlich kennen.";
export const HAKEN_TITEL = "Ausweis, Führungszeugnis und Praxis eingesehen";
export const HAKEN_ARIA = "Haken: Ausweis, Führungszeugnis und Praxis eingesehen. Erklärung öffnen";

export const NACHWEIS_SYMBOL_LABELS = {
  ausweis: "Ausweis",
  fuehrungszeugnis: "Führungszeugnis",
  praxis: "Praxis",
} as const;

export function nachweisSymbolLabel(
  kind: keyof typeof NACHWEIS_SYMBOL_LABELS,
  viewedOn: string | null | undefined,
): string {
  const date = formatGermanDate(viewedOn);
  const name = NACHWEIS_SYMBOL_LABELS[kind];
  return date ? `${name} eingesehen am ${date}` : `${name} eingesehen`;
}

/** F3: Anfrage nur an Sitter mit eingesehenem Führungszeugnis. Eltern: "ihr/euch". */
export const ANFRAGE_OHNE_FZ_HINWEIS =
  "Anfragen geht, sobald inkludly das Führungszeugnis eingesehen hat. Schreiben könnt ihr schon jetzt.";
