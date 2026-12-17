/**
 * Sichtvermerke für Ausweis, Praxis- und Ausbildungsnachweis (#77).
 * Vorbild: fuehrungszeugnisSighting.ts. Ein Mensch sieht die Datei, setzt
 * den Vermerk, danach wird die Datei gelöscht. Keine KI-Freigabe.
 * Tabelle: sitter_nachweis_sightings (Migration 20261216001200).
 */
import { QUALIFICATION_OPTIONS } from "./matchingCatalog";
export {
  nachweisKindForDocument,
  nachweisNeverToAi,
  selectUnprocessedCopiesDue,
  UNPROCESSED_NACHWEIS_RETENTION_DAYS,
  type NachweisKind,
  type SightingNachweisKind,
} from "../../supabase/functions/_shared/nachweise";
import type { SightingNachweisKind } from "../../supabase/functions/_shared/nachweise";

/** Gleiche Liste wie CHECK sitter_nachweis_sightings_taetigkeit. */
export const TAETIGKEIT_OPTIONS = [
  { key: "integrationshilfe", label: "Integrationshilfe" },
  { key: "schulbegleitung", label: "Schulbegleitung" },
  { key: "fed", label: "Familienentlastender Dienst (FED)" },
  { key: "wohngruppe", label: "Wohngruppe" },
  { key: "heilpaedagogische_kita", label: "Heilpädagogische oder integrative Kita" },
  { key: "foerderschule", label: "Förderschule" },
  { key: "ambulante_pflege", label: "Ambulante Kinderkrankenpflege" },
  { key: "kurzzeitpflege", label: "Kurzzeitpflege" },
  { key: "sonstiges", label: "Sonstiges" },
] as const;

/** Gleiche Liste wie CHECK sitter_nachweis_sightings_nachweis_art. */
export const NACHWEIS_ART_OPTIONS = [
  { key: "arbeitszeugnis", label: "Arbeitszeugnis" },
  { key: "arbeitsvertrag", label: "Arbeitsvertrag" },
  { key: "traegerbescheinigung", label: "Bescheinigung des Trägers" },
] as const;

export const ABSCHLUSS_STATUS_OPTIONS = [
  { key: "abgeschlossen", label: "Abgeschlossen" },
  { key: "laufend", label: "Laufend" },
] as const;

/** Abschlüsse aus QUALIFICATION_OPTIONS, gleiche Liste wie CHECK sitter_nachweis_sightings_abschluss. */
export const ABSCHLUSS_KEYS = QUALIFICATION_OPTIONS.map((q) => q.key);

export type Taetigkeit = (typeof TAETIGKEIT_OPTIONS)[number]["key"];
export type NachweisArt = (typeof NACHWEIS_ART_OPTIONS)[number]["key"];
export type AbschlussStatus = (typeof ABSCHLUSS_STATUS_OPTIONS)[number]["key"];
export type NachweisOutcome = "eingesehen" | "nicht_ausreichend";

export type NachweisSightingRow = {
  sitter_profile_id: string;
  document_id: string;
  kind: SightingNachweisKind;
  outcome: NachweisOutcome;
  reason: string | null;
  viewed_at: string;
  recorded_by: string | null;
  name_matches: boolean | null;
  taetigkeit: string | null;
  care_needs: string[] | null;
  started_on: string | null;
  ended_on: string | null;
  nachweis_art: string | null;
  abschluss: string | null;
  abschluss_status: string | null;
};

export type NachweisSightingInput = {
  kind: SightingNachweisKind;
  outcome: NachweisOutcome;
  sitterProfileId: string;
  documentId: string;
  viewedOn: string;
  today: string;
  recordedBy: string | null;
  reason?: string;
  nameMatches?: boolean | null;
  taetigkeit?: string;
  careNeeds?: string[];
  /** "JJJJ-MM" wie aus <input type="month"> */
  startedMonth?: string;
  /** "JJJJ-MM" oder leer für "laufend" */
  endedMonth?: string;
  ongoing?: boolean;
  nachweisArt?: string;
  abschluss?: string;
  abschlussStatus?: string;
};

export type NachweisSightingError =
  | "viewed_on_required"
  | "viewed_in_future"
  | "reason_required"
  | "reason_too_long"
  | "name_match_required"
  | "taetigkeit_required"
  | "care_needs_required"
  | "start_required"
  | "start_in_future"
  | "end_required"
  | "end_before_start"
  | "end_in_future"
  | "nachweis_art_required"
  | "abschluss_required"
  | "abschluss_status_required";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2024-03" → "2024-03-01", sonst null. */
export function monthToDate(value: string | null | undefined): string | null {
  if (typeof value !== "string") return null;
  const match = MONTH.exec(value.trim());
  return match ? `${match[1]}-${match[2]}-01` : null;
}

function includesKey(options: readonly { key: string }[], value: string | undefined): boolean {
  return typeof value === "string" && options.some((o) => o.key === value);
}

/**
 * Prüft die Felder vor dem Insert. Die Datenbank prüft dasselbe noch einmal
 * (CHECK-Constraints und Trigger), das hier ist nur für klare Meldungen.
 */
export function nachweisSightingInsert(
  input: NachweisSightingInput,
): { ok: true; table: "sitter_nachweis_sightings"; row: NachweisSightingRow } | { ok: false; error: NachweisSightingError } {
  if (!ISO_DATE.test(input.viewedOn)) return { ok: false, error: "viewed_on_required" };
  if (ISO_DATE.test(input.today) && input.viewedOn > input.today) {
    return { ok: false, error: "viewed_in_future" };
  }

  const row: NachweisSightingRow = {
    sitter_profile_id: input.sitterProfileId,
    document_id: input.documentId,
    kind: input.kind,
    outcome: input.outcome,
    reason: null,
    viewed_at: input.viewedOn,
    recorded_by: input.recordedBy,
    name_matches: null,
    taetigkeit: null,
    care_needs: null,
    started_on: null,
    ended_on: null,
    nachweis_art: null,
    abschluss: null,
    abschluss_status: null,
  };

  if (input.outcome === "nicht_ausreichend") {
    const reason = (input.reason ?? "").trim();
    if (!reason) return { ok: false, error: "reason_required" };
    if (reason.length > 500) return { ok: false, error: "reason_too_long" };
    row.reason = reason;
    if (input.kind === "ausweis" && typeof input.nameMatches === "boolean") {
      row.name_matches = input.nameMatches;
    }
    return { ok: true, table: "sitter_nachweis_sightings", row };
  }

  if (input.kind === "ausweis") {
    if (typeof input.nameMatches !== "boolean") return { ok: false, error: "name_match_required" };
    row.name_matches = input.nameMatches;
    return { ok: true, table: "sitter_nachweis_sightings", row };
  }

  if (input.kind === "praxis") {
    if (!includesKey(TAETIGKEIT_OPTIONS, input.taetigkeit)) return { ok: false, error: "taetigkeit_required" };
    const needs = Array.from(new Set((input.careNeeds ?? []).filter((n) => typeof n === "string" && n)));
    if (needs.length === 0) return { ok: false, error: "care_needs_required" };
    const started = monthToDate(input.startedMonth);
    if (!started) return { ok: false, error: "start_required" };
    const thisMonth = ISO_DATE.test(input.today) ? `${input.today.slice(0, 7)}-01` : null;
    if (thisMonth && started > thisMonth) return { ok: false, error: "start_in_future" };
    let ended: string | null = null;
    if (!input.ongoing) {
      ended = monthToDate(input.endedMonth);
      if (!ended) return { ok: false, error: "end_required" };
      if (ended < started) return { ok: false, error: "end_before_start" };
      if (thisMonth && ended > thisMonth) return { ok: false, error: "end_in_future" };
    }
    if (!includesKey(NACHWEIS_ART_OPTIONS, input.nachweisArt)) return { ok: false, error: "nachweis_art_required" };
    row.taetigkeit = input.taetigkeit!;
    row.care_needs = needs;
    row.started_on = started;
    row.ended_on = ended;
    row.nachweis_art = input.nachweisArt!;
    return { ok: true, table: "sitter_nachweis_sightings", row };
  }

  if (!ABSCHLUSS_KEYS.includes(input.abschluss as (typeof ABSCHLUSS_KEYS)[number])) {
    return { ok: false, error: "abschluss_required" };
  }
  if (!includesKey(ABSCHLUSS_STATUS_OPTIONS, input.abschlussStatus)) {
    return { ok: false, error: "abschluss_status_required" };
  }
  row.abschluss = input.abschluss!;
  row.abschluss_status = input.abschlussStatus!;
  return { ok: true, table: "sitter_nachweis_sightings", row };
}

/** Neuester Vermerk zu einem Dokument, oder null. */
export function latestSightingForDocument<T extends { document_id: string | null; viewed_at: string; created_at?: string | null }>(
  sightings: T[],
  documentId: string,
): T | null {
  const rows = sightings.filter((s) => s.document_id === documentId);
  if (rows.length === 0) return null;
  return rows.sort((a, b) =>
    `${b.viewed_at} ${b.created_at ?? ""}`.localeCompare(`${a.viewed_at} ${a.created_at ?? ""}`),
  )[0];
}
