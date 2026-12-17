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
export const MANUAL_REVIEW_LABEL = "Wird manuell geprüft";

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
