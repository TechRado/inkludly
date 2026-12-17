import { supabase } from "@/integrations/supabase/client";

/**
 * Haken (#79): nur wenn Ausweis, Führungszeugnis (aktuell) und mindestens ein
 * Praxisnachweis eingesehen sind. Daten kommen aus der Funktion
 * public.sitter_nachweis_haken (Migration 20261216001400). Sie liefert nur
 * ja/nein und drei Daten, damit auch Eltern ohne Login den Haken sehen.
 * Der Haken gibt keine zusätzlichen Ranking-Punkte.
 */
export interface NachweisHaken {
  haken: boolean;
  ausweisViewedAt: string | null;
  fuehrungszeugnisViewedAt: string | null;
  praxisViewedAt: string | null;
}

export const KEIN_NACHWEIS: NachweisHaken = {
  haken: false,
  ausweisViewedAt: null,
  fuehrungszeugnisViewedAt: null,
  praxisViewedAt: null,
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

function asDate(value: unknown): string | null {
  return typeof value === "string" && DATE_RE.test(value) ? value.slice(0, 10) : null;
}

/** Haken nur, wenn alle drei Daten da sind. */
export function hatHaken(n: Omit<NachweisHaken, "haken">): boolean {
  return !!n.ausweisViewedAt && !!n.fuehrungszeugnisViewedAt && !!n.praxisViewedAt;
}

/**
 * Zeile aus der RPC in ein NachweisHaken. Der Haken wird im Client aus den
 * drei Daten neu berechnet und nur gezeigt, wenn auch die Datenbank ja sagt.
 */
export function nachweisHakenFromRow(row: Record<string, unknown> | null | undefined): NachweisHaken {
  if (!row) return KEIN_NACHWEIS;
  const dates = {
    ausweisViewedAt: asDate(row.ausweis_viewed_at),
    fuehrungszeugnisViewedAt: asDate(row.fuehrungszeugnis_viewed_at),
    praxisViewedAt: asDate(row.praxis_viewed_at),
  };
  return { ...dates, haken: row.haken === true && hatHaken(dates) };
}

export const NACHWEIS_HAKEN_MAX_IDS = 200;

/** Lädt den Haken für mehrere Sitter. Fehler: leer, nie ein falscher Haken. */
export async function fetchNachweisHaken(
  sitterProfileIds: string[],
): Promise<Record<string, NachweisHaken>> {
  const ids = Array.from(new Set(sitterProfileIds)).slice(0, NACHWEIS_HAKEN_MAX_IDS);
  if (ids.length === 0) return {};
  // Funktion steht erst nach dem Einspielen der Migration in den Typen.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("sitter_nachweis_haken", {
    _sitter_profile_ids: ids,
  });
  if (error || !Array.isArray(data)) return {};
  const result: Record<string, NachweisHaken> = {};
  for (const row of data as Record<string, unknown>[]) {
    if (typeof row.sitter_profile_id === "string") {
      result[row.sitter_profile_id] = nachweisHakenFromRow(row);
    }
  }
  return result;
}
