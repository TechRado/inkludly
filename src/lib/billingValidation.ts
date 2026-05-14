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

/** Deutsche PLZ: exakt 5 Ziffern, keine Buchstaben/Leerzeichen. */
const isValidGermanPostalCode = (v: string | null | undefined): boolean =>
  typeof v === "string" && /^\d{5}$/.test(v.trim());

/** Erkennt, ob eine "Straße" wahrscheinlich bereits die Hausnummer enthält
 *  (endet auf Ziffer + optional Buchstaben-Suffix wie 12a). */
const streetLikelyContainsHouseNumber = (v: string | null | undefined): boolean =>
  typeof v === "string" && /\s\d+\s*[a-zA-Z]?\s*$/.test(v.trim());

/** Hausnummer-Format: führende Ziffer(n), optional Buchstaben-/Schrägstrich-Suffix. */
const isPlausibleHouseNumber = (v: string | null | undefined): boolean =>
  typeof v === "string" && /^\d+\s*[a-zA-Z]?(\s*[/-]\s*\d+\s*[a-zA-Z]?)?$/.test(v.trim());

/** Validiert einen Adressblock und schiebt sowohl fehlende als auch
 *  unvollständig/teilweise vorhandene Felder in `missing`. */
function validateAddressBlock(
  scope: BillingMissingScope,
  link: string,
  who: string,
  street: string | null | undefined,
  houseNumber: string | null | undefined,
  postalCode: string | null | undefined,
  city: string | null | undefined,
  out: BillingMissingField[],
) {
  const sFilled = isFilled(street);
  const hFilled = isFilled(houseNumber);
  const pFilled = isFilled(postalCode);
  const cFilled = isFilled(city);

  // Komplett-fehlend ODER teilweise (nur Straße / nur Hausnummer)
  if (!sFilled) {
    out.push({
      scope,
      field: "street",
      label: hFilled
        ? `Straße fehlt – nur Hausnummer hinterlegt (${who})`
        : `Straße (${who})`,
      link,
    });
  }
  if (!hFilled) {
    out.push({
      scope,
      field: "house_number",
      label: sFilled
        ? `Hausnummer fehlt – nur Straße hinterlegt (${who})`
        : `Hausnummer (${who})`,
      link,
    });
  }
  // Beide vorhanden → Format-Plausibilität
  if (sFilled && hFilled) {
    if (streetLikelyContainsHouseNumber(street)) {
      out.push({
        scope,
        field: "street_format",
        label: `Straße enthält vermutlich die Hausnummer – bitte trennen (${who})`,
        link,
      });
    }
    if (!isPlausibleHouseNumber(houseNumber)) {
      out.push({
        scope,
        field: "house_number_format",
        label: `Hausnummer ungültig – z. B. „12", „12a", „12/3" (${who})`,
        link,
      });
    }
  }

  // PLZ / Ort
  if (!pFilled) {
    out.push({
      scope,
      field: "postal_code",
      label: cFilled ? `PLZ fehlt – nur Ort hinterlegt (${who})` : `PLZ (${who})`,
      link,
    });
  } else if (!isValidGermanPostalCode(postalCode)) {
    out.push({
      scope,
      field: "postal_code_format",
      label: `PLZ ungültig – 5 Ziffern erforderlich (${who})`,
      link,
    });
  }
  if (!cFilled) {
    out.push({
      scope,
      field: "city",
      label: pFilled ? `Ort fehlt – nur PLZ hinterlegt (${who})` : `Ort (${who})`,
      link,
    });
  }
}

export function validateBillingReadiness(input: BillingReadinessInput): BillingReadinessResult {
  const missing: BillingMissingField[] = [];

  // ── Antragsteller:in (Eltern) ───────────────────────────────────
  validateAddressBlock(
    "parent",
    "/eltern/profil",
    "Antragsteller:in",
    input.parent.street,
    input.parent.houseNumber,
    input.parent.postalCode,
    input.parent.city,
    missing,
  );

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
  validateAddressBlock(
    "sitter",
    sitterLink,
    input.sitter.name,
    input.sitter.street,
    input.sitter.houseNumber,
    input.sitter.postalCode,
    input.sitter.city,
    missing,
  );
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
