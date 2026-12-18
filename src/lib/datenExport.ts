import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Datenexport (F7, Art. 15 und 20 DSGVO): sammelt alles, was der Nutzer selbst
 * lesen darf, und gibt es als JSON zurück. Läuft im Browser mit dem Nutzer-Login,
 * RLS bestimmt, was drin ist. Nichts geht an einen Server oder in Logs.
 */
type Abfrage = { name: string; tabelle: string; spalte: string; wert: "user" | "profile" | "sitter" };

const ABFRAGEN: Abfrage[] = [
  { name: "profil", tabelle: "profiles", spalte: "user_id", wert: "user" },
  { name: "private_angaben", tabelle: "profiles_private", spalte: "user_id", wert: "user" },
  { name: "rollen", tabelle: "user_roles", spalte: "user_id", wert: "user" },
  { name: "kinder", tabelle: "children", spalte: "parent_id", wert: "user" },
  { name: "buchungen_als_familie", tabelle: "bookings", spalte: "parent_id", wert: "user" },
  { name: "bewertungen", tabelle: "reviews", spalte: "parent_id", wert: "user" },
  { name: "favoriten", tabelle: "favorites", spalte: "parent_id", wert: "user" },
  { name: "gespraeche_als_familie", tabelle: "conversations", spalte: "parent_id", wert: "user" },
  { name: "gespraeche_als_sitter", tabelle: "conversations", spalte: "sitter_user_id", wert: "user" },
  { name: "eigene_nachrichten", tabelle: "messages", spalte: "sender_id", wert: "user" },
  { name: "benachrichtigungen", tabelle: "notifications", spalte: "user_id", wert: "user" },
  { name: "feedback", tabelle: "feedback", spalte: "user_id", wert: "user" },
  { name: "einwilligungen", tabelle: "health_data_consents", spalte: "user_id", wert: "user" },
  { name: "sitter_profil", tabelle: "sitter_profiles", spalte: "profile_id", wert: "profile" },
  { name: "sitter_private_angaben", tabelle: "sitter_profiles_private", spalte: "user_id", wert: "user" },
  { name: "buchungen_als_sitter", tabelle: "bookings", spalte: "sitter_profile_id", wert: "sitter" },
  { name: "sitter_zeiten", tabelle: "sitter_time_slots", spalte: "sitter_profile_id", wert: "sitter" },
  { name: "sitter_ausbildungen", tabelle: "sitter_educations", spalte: "sitter_profile_id", wert: "sitter" },
  { name: "sitter_kompetenzen", tabelle: "sitter_care_competencies", spalte: "sitter_profile_id", wert: "sitter" },
  { name: "sitter_dokumente", tabelle: "sitter_documents", spalte: "sitter_profile_id", wert: "sitter" },
];

export type DatenExport = {
  erstellt_am: string;
  hinweis: string;
  daten: Record<string, unknown[]>;
  nicht_lesbar: string[];
};

export async function sammleEigeneDaten(client: SupabaseClient, userId: string): Promise<DatenExport> {
  const daten: Record<string, unknown[]> = {};
  const nichtLesbar: string[] = [];

  const { data: profil } = await client.from("profiles").select("id").eq("user_id", userId).maybeSingle();
  const profileId = (profil as { id?: string } | null)?.id ?? null;
  let sitterId: string | null = null;
  if (profileId) {
    const { data: sp } = await client.from("sitter_profiles").select("id").eq("profile_id", profileId).maybeSingle();
    sitterId = (sp as { id?: string } | null)?.id ?? null;
  }

  for (const a of ABFRAGEN) {
    const wert = a.wert === "user" ? userId : a.wert === "profile" ? profileId : sitterId;
    if (!wert) continue;
    const { data, error } = await client.from(a.tabelle).select("*").eq(a.spalte, wert).limit(5000);
    if (error) {
      nichtLesbar.push(a.name);
      continue;
    }
    daten[a.name] = data ?? [];
  }

  return {
    erstellt_am: new Date().toISOString(),
    hinweis:
      "Export aus inkludly. Enthält die Daten, die dein Konto lesen darf. Fragen: datenschutz@inkludly.de",
    daten,
    nicht_lesbar: nichtLesbar,
  };
}

export function exportDateiname(datum = new Date()): string {
  return `inkludly-daten-${datum.toISOString().slice(0, 10)}.json`;
}
