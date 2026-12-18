import type { SupabaseClient } from "@supabase/supabase-js";

// #131: Neue Fachkraft-Konten haben noch kein Sitterprofil. Ohne Profil lässt sich
// nichts speichern, nichts hochladen, und das Konto erscheint nicht in der Suche.
// Beim ersten Öffnen von /sitter/profil legen wir deshalb eine leere Zeile an.
// RLS (#119) erlaubt das nur mit Rolle fachkraft und nur für das eigene Profil.

type Row = Record<string, unknown> & { id: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any, any, any>;

const UNIQUE_VIOLATION = "23505";

export async function loadOrCreateOwnSitterProfile(
  client: Client,
  profileId: string,
  isFachkraft: boolean,
): Promise<Row | null> {
  const load = () => client.from("sitter_profiles").select("*").eq("profile_id", profileId).maybeSingle();

  const { data: existing, error: loadError } = await load();
  if (loadError) throw loadError;
  if (existing) return existing as Row;
  if (!isFachkraft) return null;

  const { data: created, error: insertError } = await client
    .from("sitter_profiles")
    .insert({ profile_id: profileId })
    .select("*")
    .single();
  if (!insertError) return created as Row;

  // Zwei Tabs gleichzeitig: Die andere Anfrage war schneller, also neu laden.
  if (insertError.code === UNIQUE_VIOLATION) {
    const { data: again, error: againError } = await load();
    if (againError) throw againError;
    return (again as Row | null) ?? null;
  }
  throw insertError;
}
