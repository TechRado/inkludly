/**
 * Fachkraft oder Privatperson (Entscheidung Alex, 18.12.2026).
 *
 * Sitter dürfen beides sein. Eltern filtern in der Suche nach Fachkraft,
 * Privatperson oder beiden. Standard ist beides.
 *
 * Fachkraft heißt hier: inkludly hat einen Ausbildungsnachweis eingesehen,
 * der Abschluss steht in FACHKRAFT_ABSCHLUESSE und ist abgeschlossen.
 * Eine Selbstangabe reicht nicht. Alle anderen Sitter zählen als Privatperson.
 * Das ist keine Wertung: Erfahrung zählt im Ranking mehr als Ausbildung.
 *
 * Gleiche Liste wie ausbildung_zaehlt in public.sitter_ranking_points
 * (Migration 20261217001200_ranking_praxis.sql).
 */
export const FACHKRAFT_ABSCHLUESSE = [
  "sonderpaedagogik",
  "heilpaedagogik",
  "heilerziehungspflege",
  "pflegefachkraft",
  "erzieher",
] as const;

export type SitterGruppe = "fachkraft" | "privat";
export type SitterGruppeFilter = "beide" | SitterGruppe;

export const SITTER_GRUPPE_FILTER_DEFAULT: SitterGruppeFilter = "beide";

export const SITTER_GRUPPE_FILTER_LABEL = "Wer betreut?";
export const SITTER_GRUPPE_FILTER_OPTIONS: { value: SitterGruppeFilter; label: string }[] = [
  { value: "beide", label: "Alle" },
  { value: "fachkraft", label: "Fachkräfte" },
  { value: "privat", label: "Privatpersonen" },
];
export const SITTER_GRUPPE_FILTER_HINT =
  "Fachkraft heißt: inkludly hat den Abschluss eingesehen. Privatpersonen bringen oft viel Erfahrung aus dem eigenen Alltag mit.";

/** Zeile aus der View sitter_nachweise_public (kind = 'ausbildung'). */
export interface AusbildungZeile {
  abschluss: string | null;
  abschluss_status: string | null;
  viewed_at: string | null;
}

export interface SitterGruppeInfo {
  gruppe: SitterGruppe;
  /** Spätestes "eingesehen am" eines zählenden Abschlusses, sonst null. */
  ausbildungViewedAt: string | null;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

export function zaehltAlsFachkraft(z: AusbildungZeile): boolean {
  return (
    !!z.abschluss &&
    (FACHKRAFT_ABSCHLUESSE as readonly string[]).includes(z.abschluss) &&
    z.abschluss_status === "abgeschlossen"
  );
}

export function sitterGruppe(zeilen: AusbildungZeile[] | null | undefined): SitterGruppeInfo {
  let viewedAt: string | null = null;
  let fachkraft = false;
  for (const z of zeilen ?? []) {
    if (!zaehltAlsFachkraft(z)) continue;
    fachkraft = true;
    const d = typeof z.viewed_at === "string" && DATE_RE.test(z.viewed_at) ? z.viewed_at.slice(0, 10) : null;
    if (d && (!viewedAt || d > viewedAt)) viewedAt = d;
  }
  return { gruppe: fachkraft ? "fachkraft" : "privat", ausbildungViewedAt: fachkraft ? viewedAt : null };
}

/** Fehlt die Info (z. B. Ladefehler), zählt der Sitter als Privatperson. */
export function passtZuGruppe(gruppe: SitterGruppe | null | undefined, filter: SitterGruppeFilter): boolean {
  if (filter === "beide") return true;
  return (gruppe ?? "privat") === filter;
}

/** Badge auf der Karte. Nur für Fachkräfte, Privatpersonen bekommen kein Etikett. */
export function fachkraftBadgeLabel(viewedAt: string | null | undefined): string {
  const m = typeof viewedAt === "string" ? /^(\d{4})-(\d{2})-(\d{2})/.exec(viewedAt) : null;
  return m ? `Fachkraft, Abschluss eingesehen am ${m[3]}.${m[2]}.${m[1]}` : "Fachkraft, Abschluss eingesehen";
}
