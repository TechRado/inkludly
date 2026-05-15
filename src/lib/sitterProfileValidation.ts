// Centralised validation for the sitter profile page.
// Each validator returns ok + a flat { fieldKey: errorMessage } map,
// so callers can render inline errors without re-deriving messages.

export type ValidationResult = {
  ok: boolean;
  errors: Record<string, string>;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLZ_RE = /^\d{5}$/;
const DIGITS_ONLY = /\D/g;

export function validateBasics(input: {
  fullName: string;
  city: string;
  bio: string;
  avatarUrl: string | null;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!input.fullName?.trim()) errors.fullName = "Name ist erforderlich";
  else if (input.fullName.trim().length < 3) errors.fullName = "Mindestens 3 Zeichen";

  if (!input.city?.trim()) errors.city = "Stadt ist erforderlich";

  if (!input.bio?.trim()) errors.bio = "Bitte erzähl etwas über dich";
  else if (input.bio.trim().length < 30) errors.bio = "Mindestens 30 Zeichen, damit Eltern dich kennenlernen";

  if (!input.avatarUrl) errors.avatar = "Ein Profilbild hilft beim Matching";

  return { ok: Object.keys(errors).length === 0, errors };
}

export function validateAvailability(slots: { day: number; slot: string }[]): ValidationResult {
  const errors: Record<string, string> = {};
  if (!slots || slots.length === 0) {
    errors.slots = "Bitte wähle mindestens einen Zeitslot";
  }
  return { ok: Object.keys(errors).length === 0, errors };
}

export function validateBilling(input: {
  street: string;
  houseNumber: string;
  postalCode: string;
  city: string;
  phone: string;
  email: string;
  birthDate: string;
  taxId: string;
  qualCategory: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.street?.trim()) errors.billingStreet = "Straße erforderlich";
  if (!input.houseNumber?.trim()) errors.billingHouseNumber = "Nr. erforderlich";

  if (!input.postalCode?.trim()) errors.billingPostalCode = "PLZ erforderlich";
  else if (!PLZ_RE.test(input.postalCode.trim())) errors.billingPostalCode = "5 Ziffern erwartet";

  if (!input.city?.trim()) errors.billingCity = "Ort erforderlich";

  if (!input.phone?.trim()) errors.billingPhone = "Telefon erforderlich";
  else if (input.phone.replace(DIGITS_ONLY, "").length < 6) errors.billingPhone = "Telefon zu kurz";

  if (!input.email?.trim()) errors.billingEmail = "E-Mail erforderlich";
  else if (!EMAIL_RE.test(input.email.trim())) errors.billingEmail = "Ungültige E-Mail";

  if (!input.birthDate) {
    errors.billingBirthDate = "Geburtsdatum erforderlich";
  } else {
    const d = new Date(input.birthDate);
    if (Number.isNaN(d.getTime())) {
      errors.billingBirthDate = "Ungültiges Datum";
    } else {
      const ageMs = Date.now() - d.getTime();
      const ageYears = ageMs / (1000 * 60 * 60 * 24 * 365.25);
      if (ageYears < 18) errors.billingBirthDate = "Mindestens 18 Jahre alt";
    }
  }

  if (input.taxId && input.taxId.replace(DIGITS_ONLY, "").length !== 11) {
    errors.billingTaxId = "Steuer-ID hat 11 Ziffern (oder leer lassen)";
  }

  if (!input.qualCategory) {
    errors.billingQualCategory = "Bitte Qualifikations-Kategorie wählen";
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

// Map error-field-keys to the tab they belong to, so the page can jump there.
export const FIELD_TO_TAB: Record<string, string> = {
  fullName: "profil",
  city: "profil",
  bio: "profil",
  avatar: "profil",
  slots: "verfuegbarkeit",
  billingStreet: "abrechnung",
  billingHouseNumber: "abrechnung",
  billingPostalCode: "abrechnung",
  billingCity: "abrechnung",
  billingPhone: "abrechnung",
  billingEmail: "abrechnung",
  billingBirthDate: "abrechnung",
  billingTaxId: "abrechnung",
  billingQualCategory: "abrechnung",
};

export function firstTabWithError(errors: Record<string, string>): string | null {
  for (const key of Object.keys(errors)) {
    if (FIELD_TO_TAB[key]) return FIELD_TO_TAB[key];
  }
  return null;
}
