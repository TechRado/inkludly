import { supabase } from "@/integrations/supabase/client";

export interface ProfilePrivate {
  signature_data: string | null;
  street: string | null;
  house_number: string | null;
}

export const EMPTY_PRIVATE: ProfilePrivate = {
  signature_data: null,
  street: "",
  house_number: "",
};

/**
 * Lädt private Profilfelder (Signatur, Straße, Hausnummer).
 * Nur sichtbar für den Eigentümer (RLS).
 */
export async function loadProfilePrivate(userId: string): Promise<ProfilePrivate> {
  const { data, error } = await supabase
    .from("profiles_private")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("[privateProfile] loadProfilePrivate failed", error);
    throw error;
  }
  if (!data) return { ...EMPTY_PRIVATE };
  return { ...EMPTY_PRIVATE, ...(data as Partial<ProfilePrivate>) };
}

/**
 * Schreibt private Profilfelder. Erstellt den Datensatz bei Bedarf.
 */
export async function saveProfilePrivate(
  userId: string,
  profileId: string,
  patch: Partial<ProfilePrivate>,
) {
  return supabase
    .from("profiles_private")
    .upsert(
      { user_id: userId, profile_id: profileId, ...patch },
      { onConflict: "user_id" },
    );
}
