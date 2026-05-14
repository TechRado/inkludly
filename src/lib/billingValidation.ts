/**
 * Pre-Flight-Validation für Verhinderungspflege-Anträge nach § 39 SGB XI.
 *
 * Die Pflegekassen verlangen vollständige Adressen aller Beteiligten,
 * die Versichertendaten des Kindes sowie Qualifikation + Kontaktdaten
 * der Ersatzpflegeperson. Fehlt etwas davon, wird der Antrag in der
 * Praxis abgelehnt oder zurückgewiesen — mit Wochen Verzögerung.
 *
 * Diese Funktion prüft alle Pflichtfelder VOR der PDF-Erstellung,
 * damit der Eltern-User klar sieht, was wo nachgetragen werden muss.
 */

export type BillingMissingScope = "parent" | "child" | "sitter";

export interface BillingMissingField {
  scope: BillingMissingScope;
  field: string;
  label: string;
  /** Route zum Profil/Page, auf der das Feld nachgetragen werden kann. */
  link: string;
}

export interface BillingReadinessInput {
  parent: {
    street?: string | null;
    houseNumber?: string | null;
    postalCode?: string | null;
    city?: string | null;
  };
  child: {
    id: string;
    healthInsurance?: string | null;
    insuranceNumber?: string | null;
    careLevel?: number | null;
  };
  sitter: {
    name: string;
    /** Nachname aus profiles.last_name. */
    lastName?: string | null;
    /** Strukturierte Adress-Felder (neu). */
    street?: string | null;
    houseNumber?: string | null;
    postalCode?: string | null;
    city?: string | null;
    phone?: string | null;
    qualificationCategory?: string | null;
    qualificationDescription?: string | null;
  };
}

export interface BillingReadinessResult {
  ok: boolean;
  missing: BillingMissingField[];
}

const isFilled = (v: string | null | undefined): boolean =>
  typeof v === "string" && v.trim().length > 0;

export function validateBillingReadiness(input: BillingReadinessInput): BillingReadinessResult {
  const missing: BillingMissingField[] = [];

  // ── Antragsteller:in (Eltern) ───────────────────────────────────
  const parentLink = "/eltern/profil";
  if (!isFilled(input.parent.street))
    missing.push({ scope: "parent", field: "street", label: "Straße (Antragsteller:in)", link: parentLink });
  if (!isFilled(input.parent.houseNumber))
    missing.push({ scope: "parent", field: "house_number", label: "Hausnummer (Antragsteller:in)", link: parentLink });
  if (!isFilled(input.parent.postalCode))
    missing.push({ scope: "parent", field: "postal_code", label: "PLZ (Antragsteller:in)", link: parentLink });
  if (!isFilled(input.parent.city))
    missing.push({ scope: "parent", field: "city", label: "Ort (Antragsteller:in)", link: parentLink });

  // ── Pflegebedürftiges Kind ──────────────────────────────────────
  const childLink = `/kind/${input.child.id}`;
  if (!isFilled(input.child.healthInsurance))
    missing.push({ scope: "child", field: "health_insurance", label: "Krankenkasse des Kindes", link: childLink });
  if (!isFilled(input.child.insuranceNumber))
    missing.push({ scope: "child", field: "insurance_number", label: "Versichertennummer des Kindes", link: childLink });
  if (input.child.careLevel == null)
    missing.push({ scope: "child", field: "care_level", label: "Pflegegrad des Kindes", link: childLink });

  // ── Ersatzpflegeperson (Sitter) ─────────────────────────────────
  // Sitter pflegt seine Daten selbst — wir können nur darauf hinweisen.
  const sitterLink = "/sitter/profil";
  if (!isFilled(input.sitter.lastName))
    missing.push({ scope: "sitter", field: "last_name", label: `Nachname (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.street))
    missing.push({ scope: "sitter", field: "street", label: `Straße (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.houseNumber))
    missing.push({ scope: "sitter", field: "house_number", label: `Hausnummer (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.postalCode))
    missing.push({ scope: "sitter", field: "postal_code", label: `PLZ (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.city))
    missing.push({ scope: "sitter", field: "city", label: `Ort (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.phone))
    missing.push({ scope: "sitter", field: "phone", label: `Telefon (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.qualificationCategory))
    missing.push({ scope: "sitter", field: "qualification_category", label: `Qualifikations-Kategorie (${input.sitter.name})`, link: sitterLink });
  if (!isFilled(input.sitter.qualificationDescription))
    missing.push({ scope: "sitter", field: "qualification_description", label: `Qualifikations-Beschreibung (${input.sitter.name})`, link: sitterLink });

  return { ok: missing.length === 0, missing };
}

/** Plausibilitäts-Soft-Warning: passt der Stundensatz zur Qualifikation?
 *  Nicht-blockierend — gibt nur Hinweis-Text oder null zurück. */
export function checkHourlyRatePlausibility(
  category: string | null | undefined,
  hourlyRate: number,
): string | null {
  if (!category) return null;
  if (category === "family" && hourlyRate > 20) {
    return `Stundensatz ${hourlyRate.toFixed(2)} € ist hoch für Familienangehörige (üblich: 10–20 €). Pflegekassen prüfen das ggf. nach.`;
  }
  if (category === "unskilled" && hourlyRate > 25) {
    return `Stundensatz ${hourlyRate.toFixed(2)} € ist hoch für ungelernte Kräfte (üblich: 12–20 €). Pflegekassen prüfen das ggf. nach.`;
  }
  if (category === "skilled" && hourlyRate > 45) {
    return `Stundensatz ${hourlyRate.toFixed(2)} € ist überdurchschnittlich für gelernte Pflegekräfte (üblich: 25–40 €).`;
  }
  return null;
}
