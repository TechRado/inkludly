// Centralised validation for the sitter profile page.
// Each validator returns ok + a flat { fieldKey: errorMessage } map,
// so callers can render inline errors without re-deriving messages.

import { VORSTELLUNG_FEHLT, VORSTELLUNG_MIN_ZEICHEN, VORSTELLUNG_ZU_KURZ } from "./vorstellung";

export type ValidationResult = {
  ok: boolean;
  errors: Record<string, string>;
};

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

  // Vorstellungstext ist Pflicht für alle Sitter (Alex, 18.12.2026).
  if (!input.bio?.trim()) errors.bio = VORSTELLUNG_FEHLT;
  else if (input.bio.trim().length < VORSTELLUNG_MIN_ZEICHEN) errors.bio = VORSTELLUNG_ZU_KURZ;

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

// Map error-field-keys to the tab they belong to, so the page can jump there.
export const FIELD_TO_TAB: Record<string, string> = {
  fullName: "profil",
  city: "profil",
  bio: "profil",
  avatar: "profil",
  slots: "verfuegbarkeit",
};

export function firstTabWithError(errors: Record<string, string>): string | null {
  for (const key of Object.keys(errors)) {
    if (FIELD_TO_TAB[key]) return FIELD_TO_TAB[key];
  }
  return null;
}
