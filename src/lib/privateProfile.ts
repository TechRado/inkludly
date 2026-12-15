import { supabase } from "@/integrations/supabase/client";
import { encryptField, decryptField, isEncrypted } from "@/lib/encryption";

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

/** Art. 9 / PII — at-rest encryption. Address lines stay plaintext for Pflegekassen-PDF
 *  via get_sitter_billing_info until a billing-side decrypt path exists. */
const SITTER_ENCRYPT_FIELDS = ["tax_id", "phone", "email", "birth_date"] as const;

async function decryptSitterField(
  value: string | null | undefined,
  userId: string,
): Promise<string | null> {
  if (value == null || value === "") return value ?? null;
  if (!isEncrypted(value)) return value;
  try {
    return (await decryptField(value, userId)) ?? null;
  } catch (err) {
    console.error("[privateProfile] decrypt failed", err);
    return null;
  }
}

export async function loadSitterPrivate(userId: string): Promise<SitterPrivate> {
  const { data, error } = await supabase
    .from("sitter_profiles_private")
    .select(
      "tax_id, address, birth_date, phone, street, house_number, postal_code, city, email, qualification_category, qualification_description",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("[privateProfile] loadSitterPrivate failed", error);
    throw error;
  }
  const row = (data ?? {}) as Partial<SitterPrivate>;
  const [tax_id, phone, email, birth_date] = await Promise.all([
    decryptSitterField(row.tax_id, userId),
    decryptSitterField(row.phone, userId),
    decryptSitterField(row.email, userId),
    decryptSitterField(row.birth_date, userId),
  ]);
  return {
    ...EMPTY_SITTER_PRIVATE,
    ...row,
    tax_id: tax_id ?? "",
    phone: phone ?? "",
    email: email ?? "",
    birth_date,
    qualification_category: (row.qualification_category as SitterQualificationCategory) ?? "",
  };
}

export async function saveSitterPrivate(
  userId: string,
  sitterProfileId: string,
  patch: Partial<SitterPrivate>,
) {
  const encrypted: Partial<SitterPrivate> = { ...patch };
  for (const key of SITTER_ENCRYPT_FIELDS) {
    const raw = patch[key];
    if (typeof raw === "string" && raw.length > 0) {
      encrypted[key] = await encryptField(raw, userId);
    }
  }
  return supabase
    .from("sitter_profiles_private")
    .upsert(
      { user_id: userId, sitter_profile_id: sitterProfileId, ...encrypted },
      { onConflict: "sitter_profile_id" },
    );
}

/** Never print ciphertext on Pflegekassen PDFs. */
export function plaintextOrEmpty(value: string | null | undefined): string {
  if (!value) return "";
  return isEncrypted(value) ? "" : value;
}
