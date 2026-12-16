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

