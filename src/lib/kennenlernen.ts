import { supabase } from "@/integrations/supabase/client";

/**
 * #81: Kennenlernen vor dem ersten Einsatz. Pflicht und unbezahlt.
 * Die Datenbank prüft alles (Migration 20261217001300). Hier stehen nur Typen,
 * Texte, die Anzeige-Logik und dünne Aufrufe der Funktionen.
 */
export type KennenlernenSeite = "eltern" | "sitter";
export type KennenlernenErgebnis = "offen" | "passt" | "passt_nicht";

export interface Kennenlernen {
  id: string;
  parent_id: string;
  sitter_profile_id: string;
  termin: string;
  vorgeschlagen_von: KennenlernenSeite;
  status: "angefragt" | "vereinbart" | "abgesagt";
  meine_seite: KennenlernenSeite;
  meine_antwort: boolean | null;
  ergebnis: KennenlernenErgebnis;
  gegenueber_name: string | null;
}

export type KennenlernenSchritt =
  | "anfragen" // noch keins oder abgesagt: Familie kann einen Termin vorschlagen
  | "warten_auf_antwort" // eigener Vorschlag, die andere Seite ist dran
  | "antworten" // Vorschlag der anderen Seite: annehmen, anderer Termin, absagen
  | "termin_steht" // vereinbart, Termin noch nicht vorbei
  | "passt_es" // Termin vorbei, eigene Antwort fehlt
  | "warten_auf_andere" // eigene Antwort da, die andere fehlt
  | "passt"
  | "passt_nicht";

export function kennenlernenSchritt(k: Kennenlernen | null, jetzt: Date = new Date()): KennenlernenSchritt {
  if (!k) return "anfragen";
  if (k.ergebnis === "passt") return "passt";
  if (k.ergebnis === "passt_nicht") return "passt_nicht";
  if (k.status === "abgesagt") return "anfragen";
  if (k.status === "angefragt") {
    return k.vorgeschlagen_von === k.meine_seite ? "warten_auf_antwort" : "antworten";
  }
  if (new Date(k.termin).getTime() > jetzt.getTime()) return "termin_steht";
  return k.meine_antwort === null ? "passt_es" : "warten_auf_andere";
}

export const KENNENLERNEN_HINWEIS = "Ein Elternteil ist die ganze Zeit dabei. Etwa 30 bis 60 Minuten. Unbezahlt.";
export const KENNENLERNEN_PFLICHT_ELTERN =
  "Vor dem ersten Einsatz lernt ihr euch kennen. Erst wenn ihr beide sagt, dass es passt, könnt ihr einen Einsatz anfragen.";
export const KENNENLERNEN_PASST_NICHT = "Es hat diesmal nicht gepasst.";
export const KENNENLERNEN_FRAGE = "Passt es?";

export function terminText(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Funktionen stehen erst nach dem Einspielen der Migration in den Typen.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (name: string, args?: Record<string, unknown>) => (supabase as any).rpc(name, args);

export async function ladeMeineKennenlernen(): Promise<Kennenlernen[]> {
  const { data, error } = await rpc("meine_kennenlernen");
  if (error) throw error;
  return (data ?? []) as Kennenlernen[];
}

export async function kennenlernenAnfragen(sitterProfileId: string, terminIso: string) {
  const { error } = await rpc("kennenlernen_anfragen", { _sitter_profile_id: sitterProfileId, _termin: terminIso });
  if (error) throw error;
}

export async function kennenlernenAntworten(
  id: string,
  aktion: "annehmen" | "anderer_termin" | "absagen",
  terminIso?: string,
) {
  const { error } = await rpc("kennenlernen_antworten", {
    _id: id,
    _aktion: aktion,
    ...(terminIso ? { _termin: terminIso } : {}),
  });
  if (error) throw error;
}

export async function kennenlernenPasst(id: string, passt: boolean) {
  const { error } = await rpc("kennenlernen_passt", { _id: id, _passt: passt });
  if (error) throw error;
}
