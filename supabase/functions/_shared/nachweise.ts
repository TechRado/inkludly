/**
 * Nachweise, die inkludly nur einsieht (#77): Führungszeugnis, Ausweis,
 * Praxisnachweis, Ausbildungsnachweis. Von allen bleibt nur ein Vermerk.
 * Die Datei wird nach dem Vermerk gelöscht, unbearbeitete nach 30 Tagen.
 *
 * Wird von der Edge Function (Deno) und vom Frontend (Vite) importiert.
 */
import { isFuehrungszeugnis } from "./certificateVerification.ts";

export type NachweisKind = "fuehrungszeugnis" | "ausweis" | "praxis" | "ausbildung";

/** Arten mit Eintrag in sitter_nachweis_sightings. */
export type SightingNachweisKind = Exclude<NachweisKind, "fuehrungszeugnis">;

/** Upload-Typen in sitter_documents.document_type. */
export const AUSWEIS_DOCUMENT_TYPE = "ausweis";
export const PRAXIS_DOCUMENT_TYPES = ["praxisnachweis", "arbeitszeugnis"] as const;
export const AUSBILDUNG_DOCUMENT_TYPE = "qualification";

export const UNPROCESSED_NACHWEIS_RETENTION_DAYS = 30;

/**
 * Art des Nachweises aus der gespeicherten Zeile. Gleiche Regel wie
 * public.nachweis_kind_for_document in der Migration 20261216001200.
 * null heißt: kein Nachweis, der eingesehen und gelöscht wird
 * (zum Beispiel Erste Hilfe am Kind).
 */
export function nachweisKindForDocument(
  documentType: string | null | undefined,
  educationLabel?: string | null,
  filePath?: string | null,
): NachweisKind | null {
  if (isFuehrungszeugnis(documentType, educationLabel, filePath)) return "fuehrungszeugnis";
  const type = (documentType ?? "").trim().toLowerCase();
  if (type === AUSWEIS_DOCUMENT_TYPE) return "ausweis";
  if ((PRAXIS_DOCUMENT_TYPES as readonly string[]).includes(type)) return "praxis";
  if (type === AUSBILDUNG_DOCUMENT_TYPE) return "ausbildung";
  return null;
}

/** Ausweis und Praxisnachweise gehen nie an eine KI. */
export function nachweisNeverToAi(documentType: string | null | undefined): boolean {
  const kind = nachweisKindForDocument(documentType);
  return kind === "ausweis" || kind === "praxis";
}

const DAY_MS = 24 * 60 * 60 * 1000;

export type RetentionDoc = {
  id: string;
  document_type: string | null;
  education_label: string | null;
  file_path: string | null;
  created_at: string;
  copy_purged_at: string | null;
};

/**
 * Dateien, die niemand bearbeitet hat und die mindestens 30 Tage liegen.
 * Bearbeitet heißt: es gibt einen Vermerk (Führungszeugnis oder Nachweis)
 * zu dieser document_id, egal ob "eingesehen" oder "nicht ausreichend".
 *
 * Übergangsfrist (#77): Ausweis, Praxis und Ausbildung zählen erst seit der
 * Migration 20261216001200. Für sie läuft die Frist ab
 * max(created_at, nachweisRetentionStart). Fehlt der Stichtag (null), wird
 * von diesen Arten nichts gelöscht. Das Führungszeugnis ist nicht betroffen.
 */
export function selectUnprocessedCopiesDue<T extends RetentionDoc>(input: {
  docs: T[];
  sightedDocumentIds: Set<string>;
  now: Date;
  nachweisRetentionStart: Date | null;
}): T[] {
  const cutoff = input.now.getTime() - UNPROCESSED_NACHWEIS_RETENTION_DAYS * DAY_MS;
  const start = input.nachweisRetentionStart?.getTime() ?? Number.NaN;
  return input.docs.filter((doc) => {
    if (doc.copy_purged_at) return false;
    if (input.sightedDocumentIds.has(doc.id)) return false;
    const kind = nachweisKindForDocument(doc.document_type, doc.education_label, doc.file_path);
    if (!kind) return false;
    const created = new Date(doc.created_at).getTime();
    if (Number.isNaN(created)) return false;
    if (kind === "fuehrungszeugnis") return created <= cutoff;
    if (Number.isNaN(start)) return false;
    return Math.max(created, start) <= cutoff;
  });
}

/**
 * Sofort-Löschung nach dem Vermerk. Beim Führungszeugnis prüft das
 * Admin-UI den Ablauf; bei den anderen Nachweisen muss der Vermerk schon
 * in der Datenbank stehen, sonst löscht die Function nichts.
 */
export function sightingPurgeAllowed(input: {
  kind: NachweisKind | null;
  hasNachweisSighting: boolean;
}): { ok: true } | { ok: false; error: "not_nachweis" | "no_sighting" } {
  if (!input.kind) return { ok: false, error: "not_nachweis" };
  if (input.kind === "fuehrungszeugnis") return { ok: true };
  if (!input.hasNachweisSighting) return { ok: false, error: "no_sighting" };
  return { ok: true };
}
