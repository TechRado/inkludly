import { supabase } from "@/integrations/supabase/client";

export interface ProfilePrivate {
  iban: string | null;
  signature_data: string | null;
  rv_number: string | null;
  insurance_number: string | null;
  street: string | null;
  house_number: string | null;
  preferred_insurance_key: string | null;
  child_name_for_billing: string | null;
  care_start_date: string | null;
  pension_application_generated_at: string | null;
}

export const EMPTY_PRIVATE: ProfilePrivate = {
  iban: "",
  signature_data: null,
  rv_number: "",
  insurance_number: "",
  street: "",
  house_number: "",
  preferred_insurance_key: null,
  child_name_for_billing: "",
  care_start_date: null,
  pension_application_generated_at: null,
};

/**
 * Lädt private Profilfelder (IBAN, Signatur, RV-Nr, Adresse, …).
 * Nur sichtbar für den Eigentümer (RLS).
 */
export async function loadProfilePrivate(userId: string): Promise<ProfilePrivate> {
  const { data } = await supabase
    .from("profiles_private")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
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

export interface SitterPrivate {
  tax_id: string | null;
  address: string | null;
  birth_date: string | null;
  phone: string | null;
}

export async function loadSitterPrivate(userId: string): Promise<SitterPrivate> {
  const { data } = await supabase
    .from("sitter_profiles_private")
    .select("tax_id, address, birth_date, phone")
    .eq("user_id", userId)
    .maybeSingle();
  const row = (data ?? {}) as Partial<SitterPrivate>;
  return {
    tax_id: row.tax_id ?? "",
    address: row.address ?? "",
    birth_date: row.birth_date ?? null,
    phone: row.phone ?? "",
  };
}

export async function saveSitterPrivate(
  userId: string,
  sitterProfileId: string,
  patch: Partial<SitterPrivate>,
) {
  return supabase
    .from("sitter_profiles_private")
    .upsert(
      { user_id: userId, sitter_profile_id: sitterProfileId, ...patch },
      { onConflict: "sitter_profile_id" },
    );
}
