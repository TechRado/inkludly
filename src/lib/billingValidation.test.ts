import { describe, it, expect } from "vitest";
import {
  validateBillingReadiness,
  checkHourlyRatePlausibility,
  type BillingReadinessInput,
} from "./billingValidation";

/** A fully-filled, valid input. Individual tests knock out one field at a time. */
const completeInput = (): BillingReadinessInput => ({
  parent: {
    street: "Musterweg",
    houseNumber: "12",
    postalCode: "42651",
    city: "Musterstadt",
  },
  child: {
    id: "child-1",
    healthInsurance: "Musterkasse",
    insuranceNumber: "X000000000",
    careLevel: 3,
  },
  sitter: {
    name: "Testperson",
    lastName: "Testperson",
    street: "Beispielallee",
    houseNumber: "7a",
    postalCode: "40210",
    city: "Beispielort",
    phone: "0000 0000000",
    qualificationCategory: "skilled",
    qualificationDescription: "Erzieherin",
  },
});

const fieldsOf = (input: BillingReadinessInput) =>
  validateBillingReadiness(input).missing.map((m) => m.field);

describe("validateBillingReadiness", () => {
  it("reports ok with no missing fields when everything is filled", () => {
    const result = validateBillingReadiness(completeInput());
    expect(result.ok).toBe(true);
    expect(result.missing).toEqual([]);
  });

  describe("parent address", () => {
    it("flags a missing street", () => {
      const input = completeInput();
      input.parent.street = null;
      expect(fieldsOf(input)).toContain("street");
    });

    it("treats whitespace-only input as missing, not as filled", () => {
      const input = completeInput();
      input.parent.city = "   ";
      expect(fieldsOf(input)).toContain("city");
    });

    it("flags a postal code that isn't exactly 5 digits", () => {
      const input = completeInput();
      input.parent.postalCode = "4265";
      expect(fieldsOf(input)).toContain("postal_code_format");
    });

    it("rejects a postal code containing letters", () => {
      const input = completeInput();
      input.parent.postalCode = "4265A";
      expect(fieldsOf(input)).toContain("postal_code_format");
    });

    it("flags a street that appears to already contain the house number", () => {
      const input = completeInput();
      input.parent.street = "Musterweg 12";
      expect(fieldsOf(input)).toContain("street_format");
    });

    it("flags an implausible house number", () => {
      const input = completeInput();
      input.parent.houseNumber = "keine";
      expect(fieldsOf(input)).toContain("house_number_format");
    });

    it("accepts house numbers with a letter or slash suffix", () => {
      for (const houseNumber of ["12", "12a", "12/3", "12-14"]) {
        const input = completeInput();
        input.parent.houseNumber = houseNumber;
        expect(fieldsOf(input)).not.toContain("house_number_format");
      }
    });

    it("tells the user which half of the address is present when only one is", () => {
      const input = completeInput();
      input.parent.street = null;
      const streetEntry = validateBillingReadiness(input).missing.find((m) => m.field === "street");
      expect(streetEntry?.label).toContain("nur Hausnummer");
    });
  });

  describe("child data", () => {
    it("flags missing insurance data and care level", () => {
      const input = completeInput();
      input.child.healthInsurance = null;
      input.child.insuranceNumber = null;
      input.child.careLevel = null;
      const fields = fieldsOf(input);
      expect(fields).toContain("health_insurance");
      expect(fields).toContain("insurance_number");
      expect(fields).toContain("care_level");
    });

    it("accepts care level 0 as provided rather than treating it as missing", () => {
      // 0 is falsy — a `!careLevel` check here would be a bug.
      const input = completeInput();
      input.child.careLevel = 0;
      expect(fieldsOf(input)).not.toContain("care_level");
    });

    it("links a missing child field to that child's own page", () => {
      const input = completeInput();
      input.child.healthInsurance = null;
      const entry = validateBillingReadiness(input).missing.find(
        (m) => m.field === "health_insurance",
      );
      expect(entry?.link).toBe("/kind/child-1");
    });
  });

  describe("sitter data", () => {
    it("flags missing last name, phone and qualification", () => {
      const input = completeInput();
      input.sitter.lastName = null;
      input.sitter.phone = null;
      input.sitter.qualificationCategory = null;
      input.sitter.qualificationDescription = null;
      const fields = fieldsOf(input);
      expect(fields).toContain("last_name");
      expect(fields).toContain("phone");
      expect(fields).toContain("qualification_category");
      expect(fields).toContain("qualification_description");
    });

    it("points sitter-side gaps at the sitter profile, which only the sitter can fill", () => {
      const input = completeInput();
      input.sitter.phone = null;
      const entry = validateBillingReadiness(input).missing.find((m) => m.field === "phone");
      expect(entry?.scope).toBe("sitter");
      expect(entry?.link).toBe("/sitter/profil");
    });
  });

  it("collects every gap in one pass instead of stopping at the first", () => {
    const result = validateBillingReadiness({
      parent: {},
      child: { id: "child-1" },
      sitter: { name: "Testperson" },
    });
    expect(result.ok).toBe(false);
    // parent address (4) + child (3) + sitter last name (1) + sitter address (4)
    // + phone (1) + qualification (2)
    expect(result.missing.length).toBeGreaterThanOrEqual(14);
  });
});

describe("checkHourlyRatePlausibility", () => {
  it("returns null when no qualification category is known", () => {
    expect(checkHourlyRatePlausibility(null, 999)).toBeNull();
  });

  it("warns about a high rate for family caregivers", () => {
    expect(checkHourlyRatePlausibility("family", 25)).toContain("Familienangehörige");
  });

  it("stays silent for a family rate at the threshold", () => {
    expect(checkHourlyRatePlausibility("family", 20)).toBeNull();
  });

  it("warns about a high rate for unskilled caregivers", () => {
    expect(checkHourlyRatePlausibility("unskilled", 30)).toContain("ungelernte");
  });

  it("allows skilled caregivers a higher rate before warning", () => {
    expect(checkHourlyRatePlausibility("skilled", 30)).toBeNull();
    expect(checkHourlyRatePlausibility("skilled", 50)).toContain("überdurchschnittlich");
  });

  it("returns null for an unknown category rather than guessing", () => {
    expect(checkHourlyRatePlausibility("something_else", 999)).toBeNull();
  });
});
