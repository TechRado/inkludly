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

/** Qualifikations-Kategorie der Ersatzpflegeperson — entscheidet über Plausibilität
 *  des Stundensatzes bei der Pflegekasse. */
export type SitterQualificationCategory =
  | "family"
  | "unskilled"
  | "skilled"
  | "professional"
  | "";

export const SITTER_QUALIFICATION_LABEL: Record<Exclude<SitterQualificationCategory, "">, string> = {
  family: "Familienangehörige:r",
  unskilled: "Ungelernt (Freund:in / Nachbar:in)",
  skilled: "Gelernte Pflegekraft (mit Ausbildung)",
  professional: "Fachkraft (z. B. dipl. Pfleger:in)",
};

export interface SitterPrivate {
  tax_id: string | null;
  /** Legacy single-line Adresse — wird weiterhin als Fallback gelesen. */
  address: string | null;
  birth_date: string | null;
  phone: string | null;
  street: string | null;
  house_number: string | null;
  postal_code: string | null;
  city: string | null;
  email: string | null;
  qualification_category: SitterQualificationCategory;
  qualification_description: string | null;
}

export const EMPTY_SITTER_PRIVATE: SitterPrivate = {
  tax_id: "",
  address: "",
  birth_date: null,
  phone: "",
  street: "",
  house_number: "",
  postal_code: "",
  city: "",
  email: "",
  qualification_category: "",
  qualification_description: "",
};

export async function loadSitterPrivate(userId: string): Promise<SitterPrivate> {
  const { data } = await supabase
    .from("sitter_profiles_private")
    .select("tax_id, address, birth_date, phone, street, house_number, postal_code, city, email, qualification_category, qualification_description")
    .eq("user_id", userId)
    .maybeSingle();
  const row = (data ?? {}) as Partial<SitterPrivate>;
  return {
    ...EMPTY_SITTER_PRIVATE,
    ...row,
    qualification_category: (row.qualification_category as SitterQualificationCategory) ?? "",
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
